import { usePreventRemove } from "@react-navigation/native";
// otp page functionalities

import {
  requestPasswordOtp,
  verifyPasswordOtp,
} from "@/api/apis/securityService";
import {
  getPasswordReset,
  acceptResetToken,
  clearPasswordReset,
  invalidateResetToken,
} from "@/utils/passwordResetSession";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useMutation } from "@tanstack/react-query";
import { TextInput } from "react-native";
import { useAlertDialog } from "./useAlertDialog";

const OTP_LENGTH = 6;
export const useOtp = () => {
  const router = useRouter();
  const { showError, showSuccess } = useAlertDialog();
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const inputRefs = useRef<(TextInput | null)[]>([]);

  const lock = useRef(false);
  const forward = useRef(false);
  const version = useRef(0);
  useFocusEffect(
    useCallback(() => {
      forward.current = false;
      invalidateResetToken();
      return () => {
        if (!forward.current) clearPasswordReset();
      };
    }, []),
  );
  const verifyMutation = useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: ({ email, otp }: { email: string; otp: string }) =>
      verifyPasswordOtp(email, otp),
    onSuccess: (data, variables) => {
      if (getPasswordReset()?.generation !== version.current) return;
      try {
        acceptResetToken(variables.email, data.resetToken, version.current);
        forward.current = true;
        verifyMutation.reset();
        setOtp(Array(OTP_LENGTH).fill(""));
        router.push("/reset-password");
      } catch (error) {
        showError(getErrorMessage(error));
      }
    },
    onError: (error) => {
      if (getPasswordReset()?.generation === version.current)
        showError(getErrorMessage(error, "Invalid OTP. Please try again."));
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  const resendMutation = useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: requestPasswordOtp,
    onSuccess: () => {
      if (getPasswordReset()?.generation !== version.current) return;
      showSuccess("OTP resent to your email");
      setOtp(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    },
    onError: (error) => {
      if (getPasswordReset()?.generation === version.current)
        showError(getErrorMessage(error, "Unable to resend OTP."));
    },
    onSettled: () => {
      lock.current = false;
    },
  });

  usePreventRemove(
    verifyMutation.isPending || resendMutation.isPending,
    () => {},
  );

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
    if (lock.current) return;
    const enteredOtp = otp.join("");

    if (enteredOtp.length !== OTP_LENGTH) {
      showError("Please enter the full 6-digit code.");
      return;
    }

    const flow = getPasswordReset();
    if (!flow || flow.email !== email.toLowerCase()) {
      showError("Please restart password reset.");
      return;
    }
    version.current = flow.generation;
    lock.current = true;
    verifyMutation.mutate({
      email,
      otp: enteredOtp,
    });
  };

  //   resend button
  const handleResend = (email: string) => {
    if (lock.current || resendMutation.isPending) {
      return;
    }

    invalidateResetToken();
    version.current = getPasswordReset()?.generation || 0;
    lock.current = true;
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
