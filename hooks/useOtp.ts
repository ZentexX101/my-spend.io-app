// otp page functionalities

import { resendOtp, verifyOtp } from "@/api/apis/authService";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { TextInput } from "react-native";
import { useAlertDialog } from "./useAlertDialog";

const OTP_LENGTH = 6;
export const useOtp = () => {
  const router = useRouter();
  const { showError, showSuccess } = useAlertDialog();
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const inputRefs = useRef<(TextInput | null)[]>([]);

  //otp verification function
  const verifyMutation = useMutation({
    mutationFn: verifyOtp,
    onSuccess: (responseData) => {
      if (
        responseData?.success === true ||
        responseData?.data?.success === true
      ) {
        router.push("/reset-password");
      } else {
        showError(responseData?.message || "Invalid OTP. Please try again.");
      }
    },
    onError: (error: unknown) => {
      showError(getErrorMessage(error, "Invalid OTP. Please try again."));
    },
  });

  //   resend otp function
  const resendMutation = useMutation({
    mutationFn: resendOtp,

    onSuccess: (responseData) => {
      if (
        responseData?.success === true ||
        responseData?.data?.success === true
      ) {
        showSuccess("OTP resent to your email");

        setOtp(Array(OTP_LENGTH).fill(""));

        inputRefs.current[0]?.focus();
      } else {
        showError(responseData?.message || "Failed to resend OTP.");
      }
    },

    onError: (error: unknown) => {
      showError(getErrorMessage(error, "Failed to resend OTP."));
    },
  });

  //otp change handle in the text box for both otp paste and single otp value
  const handleOtpChange = (text: string, index: number) => {
    // paste handling
    if (text.length > 1) {
      const pastedCode = text.replace(/[^0-9]/g, "").slice(0, OTP_LENGTH);

      // Pasted text doesnot contain any number
      if (pastedCode.length === 0) {
        showError("Please paste numbers only.");
        return;
      }

      // Always fill OTP from the first box
      const newOtp = Array(OTP_LENGTH).fill("");

      pastedCode.split("").forEach((char, i) => {
        newOtp[i] = char;
      });

      setOtp(newOtp);

      // Focus next empty box
      const nextIndex = Math.min(pastedCode.length, OTP_LENGTH - 1);

      inputRefs.current[nextIndex]?.focus();

      return;
    }

    //Normal typing

    if (text && !/^[0-9]$/.test(text)) {
      showError("Please enter numbers only.");
      return;
    }

    const newOtp = [...otp];

    newOtp[index] = text;

    setOtp(newOtp);

    // Move to next box automatically
    if (text && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  //   backspace handling
  const handleKeyPress = (e: any, index: number) => {
    const isBackspace = e.nativeEvent.key === "Backspace";

    const isCurrentInputEmpty = otp[index] === "";

    const hasPreviousInput = index > 0;

    if (isBackspace && isCurrentInputEmpty && hasPreviousInput) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // verify button
  const handleSubmit = (email: string) => {
    const enteredOtp = otp.join("");

    if (enteredOtp.length !== OTP_LENGTH) {
      showError("Please enter the full 6-digit code.");
      return;
    }

    verifyMutation.mutate({
      email,
      otp: enteredOtp,
    });
  };

  //   resend button
  const handleResend = (email: string) => {
    if (resendMutation.isPending) {
      return;
    }

    resendMutation.mutate(email);
  };
  return {
    otp,
    inputRefs,

    handleOtpChange,
    handleKeyPress,

    handleSubmit,
    handleResend,

    verifyMutation,
    resendMutation,
  };
};
