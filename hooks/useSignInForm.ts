import { useAuth } from "@/providers/AuthContexProvider";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { TextInput } from "react-native";

// Helper function to extract error message from multiple various response formats
const parseErrorMessage = (
  error: any,
  fallback: string = "Something went wrong",
): string => {
  const data = error?.response?.data || error?.data;

  if (typeof data === "string") {
    const match = data.match(/Error:\s*([^<.\n]+)/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  if (data?.message) return data.message;
  if (data?.error) return data.error;
  if (error?.message && !error.message.includes("status code")) {
    return error.message;
  }
  return fallback;
};

export const useSignInForm = () => {
  //   const { plan_name, billing_cycle } = useLocalSearchParams<{
  //     plan_name: string;
  //     billing_cycle: string;
  //   }>();
  //   const { showError, showSuccess } = useAlertDialog();
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // state for unverified user to show reverify button
  const [unverifiedUserData, setUnverifiedUserData] = useState<{
    token: string;
    user: any;
  } | null>(null);
  const [isResending, setIsResending] = useState(false);
  const passwordInputRef = useRef<TextInput>(null);

  //sign in handle function
  const handleSignIn = async () => {
    if (!email || !password) {
    }
  };
};
