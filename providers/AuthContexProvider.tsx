import { googleLogin } from "@/api/apis/authService";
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
    data?: any;
    requiresVerification?: boolean;
  }>;
  signOut: () => Promise<void>;
  checkAuthState: () => Promise<void>;
  setSession: (
    nextUser: User | null,
    jwt: string | null,
    refreshToken?: string | null,
  ) => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  setUserToken: React.Dispatch<React.SetStateAction<string | null>>;
  updateUser: (updatedUser: User) => Promise<void>;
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
      try {
        if (nextUser && jwt) {
          await Promise.all([
            SecureStore.setItemAsync(STORAGE_KEYS.token, jwt),
            AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextUser)),
            refreshToken
              ? SecureStore.setItemAsync(
                  STORAGE_KEYS.refreshToken,
                  refreshToken,
                )
              : Promise.resolve(),
          ]);
          setUser(nextUser);
          setUserToken(jwt);
          setIsAuthenticated(true);
        } else {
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
        console.error("Failed to update auth session storage:", error);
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
    try {
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.token);

      //if token is not found logout the user
      if (!token) {
        await setSession(null, null);
        return;
      }
      try {
        const freshUser = await getUserProfile();
        if (freshUser) {
          const latestToken = await SecureStore.getItemAsync(
            STORAGE_KEYS.token,
          );

          await setSession(freshUser, latestToken);
        } else {
          await setSession(null, null);
        }
      } catch (fetchError: any) {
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
          if (cachedUserStr) {
            const cachedUser = JSON.parse(cachedUserStr);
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
          if (!userData.isVerified) {
            return {
              success: false,
              requiresVerification: true,
              data: { token, user: userData },
              message: "Please verify your email address",
            };
          }
          await setSession(userData, token, refreshToken);
          return { success: true, data: data };
        } else {
          return {
            success: false,
            message: "invalid response from server",
          };
        }
      } catch (error: any) {
        console.log("URL:", error.config?.url);
        console.log("BASE URL:", error.config?.baseURL);
        console.log("STATUS:", error.response?.status);
        console.log("DATA:", error.response?.data);
        if (isAxiosError(error)) {
          if (error.response) {
            const status = error.response.status;
            const data = error.response.data;

            //handle 401 (invalid credentials)
            if (status === 401) {
              return {
                success: false,
                message: "invalid email or password",
                status: 401,
              };
            }
            // Try to extract message from various formats
            let msg = "Something went wrong. Please try again.";

            if (typeof data === "string") {
              // Try to extract from HTML error like "Error: Invalid email or password."
              const match = data.match(/Error:\s*([^<.\n]+)/i);
              if (match && match[1]) {
                msg = match[1].trim();
              }
            } else if (data && typeof data === "object") {
              const errData = data as { message?: string; error?: string };
              if (errData.message) {
                msg = errData.message;
              } else if (errData.error) {
                msg = errData.error;
              }
            }
            return {
              success: false,
              message: msg,
              status,
            };
          }
          if (error.request) {
            return {
              success: false,
              message: "Network error. Check connection.",
            };
          }
        }
        //if not server related error
        return {
          success: false,
          message: error.message || "Unexpected error. Try again.",
        };
      }
    },
    [setSession],
  );

  // sign in google oath api (google sign in pop up)

  const signInWithGoogle = useCallback(async () => {
    try {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      // sign out first to clear any cached account selection
      // this allows the user to pick a different acount on retry
      try {
        await GoogleSignin.signOut();
      } catch (e) {
        //ignore sign out errors- user might not be signed in yet
      }
      const signInResult = await GoogleSignin.signIn();
      const idToken = signInResult.data?.idToken;
      const serverAuthCode = signInResult.data?.serverAuthCode;

      if (!idToken) {
        return { success: false, message: "No Id token recieved from google" };
      }

      //send to backend -use Idtoken instead of serverAuthCode to avoid redirect_uri_mismacth
      const response = await googleLogin(idToken);

      if (response.success) {
        const data = response?.data;
        const token = data?.data?.token || data?.token;
        const refreshToken = data?.data?.refreshToken || data?.refreshToken;
        const userData = data?.user || data?.data?.user;

        if (token && userData) {
          // If response indicates a new user flow or verification needed:
          // Adjust logic based on actual backend response for new users vs existing
          // Assuming standard login success here for simplicity per request

          if (!userData.isVerified && userData.isVerified !== undefined) {
            return {
              success: false,
              requiresVerification: true,
              data: { token, user: userData },
              message: "Please verify your email address",
            };
          }
          await setSession(userData, token, refreshToken);
          //return extra data if needed for isNewuser check in UI
          return { success: true, data: data };
        } else {
          return { success: false, message: "Invalid response from server" };
        }
      } else {
        return {
          success: false,
          message: response?.message || "Google login failed",
        };
      }
    } catch (error: any) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return { success: false, message: "Sign in cancelled" };
      } else if (error.code === statusCodes.IN_PROGRESS) {
        return { success: false, message: "Sign in in progress" };
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { success: false, message: "Play services not available" };
      } else {
        console.error("Google Sign-In Error:", error);
        return {
          success: false,
          message: getErrorMessage(error, "Google sign in failed"),
        };
      }
    }
  }, [setSession]);

  //signout
  const signOut = useCallback(async (): Promise<void> => {
    try {
      await Promise.all([GoogleSignin.signOut(), setSession(null, null)]);
    } catch (error) {
      console.error("Error signing out:", error);
      await setSession(null, null);
    }
  }, [setSession]);

  // Update user in both React state and AsyncStorage cache
  const updateUser = useCallback(async (updatedUser: User) => {
    setUser(updatedUser);
    await AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(updatedUser));
  }, []);

  const value: AuthContextType = useMemo(
    () => ({
      isAuthenticated,
      isLoading,
      user,
      userToken,
      signIn,
      signInWithGoogle,
      signOut,
      checkAuthState,
      setSession,
      setUser,
      setUserToken,
      updateUser,
    }),
    [
      isAuthenticated,
      isLoading,
      user,
      userToken,
      signIn,
      signInWithGoogle,
      signOut,
      checkAuthState,
      setSession,
      updateUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
