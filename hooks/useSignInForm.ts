// sign in function and resend email verification function

import { useAuth } from "@/providers/AuthContexProvider";
import api from "@/utils/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useAlertDialog } from "./useAlertDialog";

export const useSignInForm = () => {
  const { plan_name, billing_cycle } = useLocalSearchParams<{
    plan_name: string;
    billing_cycle: string;
  }>();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const { signIn } = useAuth();
  const router = useRouter();

  const [showPassword, setShowPassWord] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [unverifiedUserData, setUnverifiedUserData] = useState<{
    token: string;
    user: any;
  } | null>(null);
  const [isResending, setIsResending] = useState<boolean>(false);
  const { showError, showSuccess } = useAlertDialog();

  // Helper function to extract error message from multiple various response formats
  const parseErrorMessage = (
    error: any,
    fallback: string = "Something Went wrong",
  ): string => {
    const data = error?.response?.data || error?.data;

    //check for html error
    if (typeof data === "string") {
      const match = data.match(/Error:\s*([^<.\n]+)/i);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (error?.message && !error.message.includes("status code"))
      return error.message;
    return fallback;
  };

  //sign in handle function
  const handleSignIn = async () => {
    if (!email || !password) {
      showError("Please enter both email and password", "Missing Information");
      return;
    }

    //validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      showError("Please enter a valid email address", "Invalid Email");
      return;
    }
    setIsLoading(true);
    //clear any previous unverified state
    setUnverifiedUserData(null);
    try {
      const result = await signIn({ email, password });
      if (result.success) {
        // Check if user needs onboarding (missing phone or currency)
        const userData =
          result.data?.data?.user || result.data?.user || result.data?.data;
        const needsOnBoarding = !userData?.phone || !userData?.currency;
        if (needsOnBoarding) {
          router.replace("/onboarding");
        } else {
          router.replace("/(tabs)/home");
        }
      } else if (result.requiresVerification) {
        setUnverifiedUserData({
          token: result.data.token,
          user: result.data.user,
        });
      } else {
        const message = result.message || "invalid email or password";
        showError(message, "Login Failed");
      }
    } catch (error: any) {
      const message = parseErrorMessage(
        error,
        "Invalid email or password. Please try again.",
      );
      showError(message, "Login Failed");
      console.error("login error", error);
    } finally {
      setIsLoading(false);
    }
  };

  //resend verification
  const handleResendVerification = async () => {
    const userEmail = unverifiedUserData?.user?.email;
    const userToken = unverifiedUserData?.token;

    if (!userEmail) {
      showError("Missing email address", "Error");
      return;
    }

    setIsResending(true);
    try {
      const response = await api.post("/auth/resend-email-verification", {
        email: userEmail,
      });

      const isSuccess = response?.data?.success || response?.status === 200;

      if (isSuccess) {
        const serializedUser = unverifiedUserData?.user
          ? JSON.stringify(unverifiedUserData.user)
          : "";

        router.push({
          pathname: "/verify-email",
          params: {
            token: userToken || "",
            user: serializedUser,
            plan_name: plan_name || "",
            billing_cycle: billing_cycle || "",
          },
        });
      } else {
        const serverMessage =
          response?.data?.message || "Failed to send verification email";
        showError(serverMessage, "Error");
      }
    } catch (error: any) {
      console.error("Resend verification error", error);
      const message = parseErrorMessage(
        error,
        "Failed to send verification email",
      );
      showError(message, "Error");
    } finally {
      setIsResending(false);
    }
  };
  return {
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassWord,
    isLoading,
    isResending,
    unverifiedUserData,
    setUnverifiedUserData,
    plan_name,
    billing_cycle,
    handleSignIn,
    handleResendVerification,
    router,
  };
};
