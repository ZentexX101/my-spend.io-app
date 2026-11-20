import { usePreventRemove } from "@react-navigation/native";
// Existing Forgot screen starts a memory-only reset flow; OTP request never authorizes password reset.
import { requestPasswordOtp } from "@/api/apis/securityService";
import {
  beginPasswordReset,
  getPasswordReset,
  clearPasswordReset,
} from "@/utils/passwordResetSession";
import { useAuth } from "@/providers/AuthContexProvider";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useMutation } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { useAlertDialog } from "./useAlertDialog";
export function useForgotPassword() {
  const { user } = useAuth();
  const owner = useRef(user?.userId);
  owner.current = user?.userId;
  const account = user?.userId;
  const router = useRouter();
  const { showError } = useAlertDialog();
  const lock = useRef(false);
  const forward = useRef(false);
  const focused = useRef(true);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      forward.current = false;
      return () => {
        focused.current = false;
        if (!forward.current) clearPasswordReset();
      };
    }, []),
  );
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: ({ email }: { email: string }) =>
      requestPasswordOtp(email.trim().toLowerCase()),
    onMutate: ({ email }) => ({
      generation: beginPasswordReset(email, account || null),
    }),
    onSuccess: (_, variables, context) => {
      if (!focused.current) return;
      if (
        owner.current !== account ||
        getPasswordReset()?.generation !== context.generation
      )
        return;
      forward.current = true;
      router.push("/otp");
    },
    onError: (error) => {
      if (owner.current === account)
        showError(getErrorMessage(error, "Unable to send password code."));
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  usePreventRemove(mutation.isPending, () => {});
  return {
    ...mutation,
    mutate: (data: { email: string }) => {
      if (lock.current) return;
      lock.current = true;
      mutation.mutate(data);
    },
  };
}
