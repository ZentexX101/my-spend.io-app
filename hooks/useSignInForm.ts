// sign in function and resend email verification function

import { useAuth } from "@/providers/AuthContexProvider";
import api from "@/utils/api";
import { getErrorMessage } from "@/utils/errrorHandler";
import { isValidEmail } from "@/utils/validators/emailValidator";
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
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [isResending, setIsResending] = useState<boolean>(false);
  const { showError, showSuccess } = useAlertDialog();

  //sign in handle function
  const handleSignIn = async () => {
    if (!email || !password) {
      showError("Please enter both email and password", "Missing Information");
      return;
    }

    //validate email format

    if (!isValidEmail(email)) {
      showError("Please enter a valid email address", "Invalid Email");
      return;
    }
    setIsLoading(true);
    //clear any previous unverified state
    setUnverifiedEmail(null);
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
        setUnverifiedEmail(email);
      } else {
        const message = result.message || "invalid email or password";
        showError(message, "Login Failed");
      }
    } catch (error: any) {
      const message = getErrorMessage(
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
    const userEmail = unverifiedEmail;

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
        router.push({
          pathname: "/verify-email",
          params: {
            email: userEmail,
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

      const message = getErrorMessage(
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
    unverifiedEmail,
    setUnverifiedEmail,
    plan_name,
    billing_cycle,
    handleSignIn,
    handleResendVerification,
  };
};
