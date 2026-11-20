import { clearPasswordReset } from "@/utils/passwordResetSession";
import type { GoogleSession } from "@/utils/googleSession";
import { clearAccountQueryCache } from "@/providers/QueryProvider";
import { googleLogin, revokeSession } from "@/api/apis/authService";
import { getUserProfile } from "@/api/apis/userService";
import api from "@/utils/api";
import { getErrorMessage } from "@/utils/errrorHandler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  GoogleSignin,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { isAxiosError } from "axios";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { User } from "../types/User";
import { setSessionExpiredHandler } from "@/utils/authEvent";
// Google auth configuration
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

//types of the return values of this context apis
interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  userToken: string | null;
  signIn: (credentials: { email: string; password: string }) => Promise<{
    success: boolean;
    data?: any;
    message?: string;
    status?: number;
    requiresVerification?: boolean;
  }>;
  signInWithGoogle: () => Promise<{
    success: boolean;
    message?: string;
    data?: GoogleSession;
    cancelled?: boolean;
    requiresVerification?: boolean;
  }>;
  signOut: () => Promise<void>;
  clearInvalidatedSession: (
    expectedAccount?: string | null,
    expectedToken?: string | null,
  ) => Promise<void>;
  checkAuthState: () => Promise<void>;
  setSession: (
    nextUser: User | null,
    jwt: string | null,
    refreshToken?: string | null,
  ) => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  setUserToken: React.Dispatch<React.SetStateAction<string | null>>;
  updateUser: (updatedUser: User) => Promise<void>;
  completeOnboardingProfile: (updatedUser: User) => Promise<void>;
  onboardingHandoff: boolean;
  finishOnboardingHandoff: () => void;
}

interface AuthContextProviderProps {
  children: ReactNode;
}

//creating the context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// the hook to use the context api values

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx)
    throw new Error("useAuth must be used within an AuthContextProvider");

  return ctx;
};

const STORAGE_KEYS = {
  token: "token",
  user: "user",
  refreshToken: "refreshToken",
};
//context provider
export const AuthContextProvider: React.FC<AuthContextProviderProps> = ({
  children,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [userToken, setUserToken] = useState<string | null>(null);
  const [handoffAccount, setHandoffAccount] = useState<string | null>(null);
  const googleSignInPending = useRef(false);
  const sessionVersion = useRef(0);
  const sessionUser = useRef<User | null>(null);
  const sessionJwt = useRef<string | null>(null);
  const profileWrites = useRef<Promise<void>>(Promise.resolve());
  const logoutOperation = useRef<Promise<void> | null>(null);
  const revokeCompleted = useRef(false);

  //configure google sighn in on mount
  useEffect(() => {
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      offlineAccess: true,
      scopes: ["profile", "email"],
    });
    checkAuthState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  //session for managing the user's login and logout state scenarios
  const setSession = useCallback(
    async (
      nextUser: User | null,
      jwt: string | null,
      refreshToken?: string | null,
    ) => {
      sessionVersion.current += 1;
      setHandoffAccount(null);
      sessionUser.current = nextUser;
      sessionJwt.current = jwt;
      clearPasswordReset();
      await profileWrites.current.catch(() => {});
      try {
        if (nextUser && jwt) {
          // A fresh login cannot inherit another account's persisted server cache.
          if (refreshToken !== undefined) {
            await clearAccountQueryCache();
            revokeCompleted.current = false;
          }
          await Promise.all([
            SecureStore.setItemAsync(STORAGE_KEYS.token, jwt),
            AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextUser)),
            refreshToken
              ? SecureStore.setItemAsync(
                  STORAGE_KEYS.refreshToken,
                  refreshToken,
                )
              : refreshToken === null
                ? SecureStore.deleteItemAsync(STORAGE_KEYS.refreshToken)
                : Promise.resolve(),
          ]);
          setUser(nextUser);
          setUserToken(jwt);
          setIsAuthenticated(true);
        } else {
          await clearAccountQueryCache();
          await Promise.all([
            SecureStore.deleteItemAsync(STORAGE_KEYS.token),
            AsyncStorage.removeItem(STORAGE_KEYS.user),
            SecureStore.deleteItemAsync(STORAGE_KEYS.refreshToken),
          ]);
          setUser(null);
          setUserToken(null);
          setIsAuthenticated(false);
        }
      } catch (error) {
        // A failed native write must prevent false login success/navigation.
        throw error;
      }
    },
    [],
  );

  // global logout function variable update in authEvent.ts file
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setSession(null, null);
    });

    return () => {
      setSessionExpiredHandler(null);
    };
  }, [setSession]);

  // this function check whether the user login or not and call sesstion to update the state

  const checkAuthState = useCallback(async () => {
    const version = sessionVersion.current;
    try {
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.token);
      if (version !== sessionVersion.current) return;

      //if token is not found logout the user
      if (!token) {
        await setSession(null, null);
        return;
      }
      try {
        const freshUser = await getUserProfile();
        if (version !== sessionVersion.current) return;
        if (freshUser) {
          const latestToken = await SecureStore.getItemAsync(
            STORAGE_KEYS.token,
          );

          const cachedText = await AsyncStorage.getItem(STORAGE_KEYS.user);
          let cached: User | null = null;
          try {
            cached = cachedText ? JSON.parse(cachedText) : null;
          } catch {
            /* Invalid cache cannot replace the validated server profile. */
          }
          if (version !== sessionVersion.current) return;
          await setSession(
            cached?.userId === freshUser.userId
              ? { ...cached, ...freshUser }
              : freshUser,
            latestToken,
          );
        } else {
          await setSession(null, null);
        }
      } catch (fetchError: any) {
        if (version !== sessionVersion.current) return;
        const status = fetchError?.response?.status;
        const responseDataStr = JSON.stringify(
          fetchError?.response?.data || {},
        );
        const isUserNotFound =
          responseDataStr.toLowerCase().includes("user not found") ||
          fetchError?.message?.toLowerCase().includes("user not found");

        // token invalid of user delete
        if (status === 401 || status === 404 || isUserNotFound) {
          await setSession(null, null);
        }
        //internet issue (user is offline)
        else if (!fetchError.response) {
          const cachedUserStr = await AsyncStorage.getItem(STORAGE_KEYS.user);
          if (version !== sessionVersion.current) return;
          if (cachedUserStr) {
            const cachedUser = JSON.parse(cachedUserStr);
            sessionUser.current = cachedUser;
            sessionJwt.current = token;
            setUser(cachedUser);
            setUserToken(token);
            setIsAuthenticated(true);
          } else {
            await setSession(null, null);
          }
        }
        // server down or other issues
        else {
          await setSession(null, null);
        }
      }
    } catch (e) {
      console.error("Error during CheckAuthState", e);
      await setSession(null, null);
    } finally {
      setIsLoading(false);
    }
  }, [setSession]);

  ///sign in with email and password

  const signIn = useCallback(
    async (credentials: { email: string; password: string }) => {
      try {
        const response = await api.post("/auth/login", credentials);
        const { data } = response;

        // extract token,refresh token,and user response
        const token = data?.data?.token || data?.token;
        const refreshToken = data?.data?.refreshToken || data?.refreshToken;
        const userData = data?.data?.user || data?.user || data?.data;

        if (token && userData) {
          await setSession(userData, token, refreshToken ?? null);
          return { success: true, data: data };
        } else {
          return {
            success: false,
            message: "invalid response from server",
          };
        }
      } catch (error: any) {
        const status = isAxiosError(error) ? error.response?.status : undefined;

        const message = getErrorMessage(
          error,
          status === 401
            ? "Invalid email or password."
            : "Unable to sign in. Please try again.",
        );

        const requiresVerification =
          status === 403 &&
          message.toLowerCase().includes("email verification required");

        return {
          success: false,
          status,
          message,
          requiresVerification,
        };
      }
    },
    [setSession],
  );

  // sign in google oath api (google sign in pop up)

  const signInWithGoogle = useCallback(async () => {
    if (googleSignInPending.current) {
      return { success: false, message: "Sign in in progress" };
    }
    googleSignInPending.current = true;

    try {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      // sign out first to clear any cached account selection
      // this allows the user to pick a different acount on retry
      try {
        await GoogleSignin.signOut();
      } catch {
        //ignore sign out errors- user might not be signed in yet
      }

      const signInResult = await GoogleSignin.signIn();
      if (signInResult.type === "cancelled")
        return { success: false, cancelled: true };
      const idToken = signInResult.data?.idToken;

      if (!idToken) {
        return { success: false, message: "No Id token recieved from google" };
      }

      //send to backend -use Idtoken instead of serverAuthCode to avoid redirect_uri_mismacth

      const response = await googleLogin(idToken);

      if (response.success) {
        const data = response.data;
        if (!data) throw new Error("Invalid Google sign-in response");
        await setSession(data.user, data.token, data.refreshToken);
        return { success: true, data };
      } else {
        return {
          success: false,
          message: response?.message || "Google login failed",
        };
      }
    } catch (error: any) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return {
          success: false,
          cancelled: true,
          message: "Sign in cancelled",
        };
      } else if (error.code === statusCodes.IN_PROGRESS) {
        return { success: false, message: "Sign in in progress" };
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { success: false, message: "Play services not available" };
      } else {
        return {
          success: false,
          message: getErrorMessage(error, "Google sign in failed"),
        };
      }
    } finally {
      googleSignInPending.current = false;
    }
  }, [setSession]);

  //signout
  const signOut = useCallback((): Promise<void> => {
    if (logoutOperation.current) return logoutOperation.current;
    sessionVersion.current += 1; // Invalidate a late startup profile response immediately.
    const operation = (async () => {
      if (!revokeCompleted.current) {
        await revokeSession();
        revokeCompleted.current = true;
      }
      // If cleanup fails, retry only cleanup: the server revoke already succeeded.
      await GoogleSignin.signOut();
      await setSession(null, null);
    })();
    logoutOperation.current = operation;
    void operation
      .finally(() => {
        logoutOperation.current = null;
      })
      .catch(() => {});
    return operation;
  }, [setSession]);

  // Only confirmed invalidation/deletion uses this local boundary; ordinary logout still requires server revoke.
  const clearInvalidatedSession = useCallback(
    async (expectedAccount?: string | null, expectedToken?: string | null) => {
      if (
        expectedAccount !== undefined &&
        sessionUser.current &&
        (sessionUser.current.userId !== expectedAccount ||
          (expectedToken !== undefined && sessionJwt.current !== expectedToken))
      )
        throw Error(
          "Your account session has changed; old cleanup was cancelled.",
        );
      sessionVersion.current++;
      sessionUser.current = null;
      sessionJwt.current = null;
      clearPasswordReset();
      setUser(null);
      setUserToken(null);
      setIsAuthenticated(false);
      setHandoffAccount(null);
      await profileWrites.current.catch(() => {});
      const results = await Promise.allSettled([
        clearAccountQueryCache(),
        SecureStore.deleteItemAsync(STORAGE_KEYS.token),
        SecureStore.deleteItemAsync(STORAGE_KEYS.refreshToken),
        AsyncStorage.removeItem(STORAGE_KEYS.user),
        GoogleSignin.signOut(),
      ]);
      if (results.some((result) => result.status === "rejected"))
        throw Error(
          "Account access has ended, but local cleanup needs another attempt.",
        );
    },
    [],
  );
  // Persist returned profiles before displaying Save success; reject/reconcile late writes from another session.
  const persistProfile = useCallback(
    (updatedUser: User, onboarding = false): Promise<void> => {
      const version = sessionVersion.current;
      const operation = profileWrites.current
        .catch(() => {})
        .then(async () => {
          if (
            version !== sessionVersion.current ||
            sessionUser.current?.userId !== updatedUser.userId
          )
            throw Error("Your account has changed.");
          const merged = { ...sessionUser.current, ...updatedUser };
          await AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(merged));
          if (
            version !== sessionVersion.current ||
            sessionUser.current?.userId !== updatedUser.userId
          ) {
            if (sessionUser.current)
              await AsyncStorage.setItem(
                STORAGE_KEYS.user,
                JSON.stringify(sessionUser.current),
              );
            else await AsyncStorage.removeItem(STORAGE_KEYS.user);
            throw Error("Your account has changed.");
          }
          sessionUser.current = merged;
          if (onboarding) setHandoffAccount(merged.userId);
          setUser(merged);
        });
      profileWrites.current = operation;
      return operation;
    },
    [],
  );
  const updateUser = useCallback(
    (updatedUser: User) => persistProfile(updatedUser),
    [persistProfile],
  );
  const completeOnboardingProfile = useCallback(
    (updatedUser: User) => persistProfile(updatedUser, true),
    [persistProfile],
  );
  const finishOnboardingHandoff = useCallback(
    () => setHandoffAccount(null),
    [],
  );

  const value: AuthContextType = useMemo(
    () => ({
      isAuthenticated,
      isLoading,
      user,
      userToken,
      signIn,
      signInWithGoogle,
      signOut,
      clearInvalidatedSession,
      checkAuthState,
      setSession,
      setUser,
      setUserToken,
      updateUser,
      completeOnboardingProfile,
      onboardingHandoff: !!user && handoffAccount === user.userId,
      finishOnboardingHandoff,
    }),
    [
      isAuthenticated,
      isLoading,
      user,
      userToken,
      signIn,
      signInWithGoogle,
      signOut,
      clearInvalidatedSession,
      checkAuthState,
      setSession,
      updateUser,
      completeOnboardingProfile,
      handoffAccount,
      finishOnboardingHandoff,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
