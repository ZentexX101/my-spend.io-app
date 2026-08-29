import { register } from "@/api/apis/authService";
import { getErrorMessage } from "@/utils/errrorHandler";
import { isValidEmail } from "@/utils/validators/emailValidator";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useAlertDialog } from "./useAlertDialog";

export const useSignUpForm = () => {
  const router = useRouter();
  const { showError, showSuccess } = useAlertDialog();
  const { plan_name, billing_cycle } = useLocalSearchParams<{
    plan_name: string;
    billing_cycle: string;
  }>();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    if (!email || !password || !confirmPassword) {
      showError("All fields are required", "Missing Information");
      return;
    }

    //email validation
    if (!isValidEmail(email)) {
      showError("Please enter a valid email address", "Invalid Email");
      return;
    }

    if (password !== confirmPassword) {
      showError("Passwords do not match", "Password Mismatch");
      return;
    }

    if (password.length < 8) {
      showError("Password must be at least 8 characters", "Weak Password");
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        email,
        password,
        firstName: "",
        lastName: "",
        country: "",
        userTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        billingCycle: billing_cycle || "monthly",
      });

      if (!res.success) {
        showError(res.message || "Registration failed", "Registration Error");
        return;
      }

      const alreadyExists =
        res.data?.data?.alreadyExists || res.data?.alreadyExists;
      if (alreadyExists) {
        showError("User already exists", "Registration Failed");
        return;
      }

      const token = res.data?.token || res.data?.data?.token;
      const user = res.data?.user || res.data?.data?.user;

      if (token) {
        router.replace({
          pathname: "/verify-email",
          params: {
            token,
            user: JSON.stringify(user),
            email,
            plan_name: plan_name || "",
            billing_cycle: billing_cycle || "monthly",
          },
        });
      } else {
        showSuccess("Account created! Please verify your email.");
        router.replace("/sign-in");
      }
    } catch (err: any) {
      showError(
        getErrorMessage(err) || "Something went wrong",
        "Registration Error",
      );
    } finally {
      setLoading(false);
    }
  };

  return {
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    loading,
    plan_name,
    billing_cycle,
    handleSignUp,
  };
};
