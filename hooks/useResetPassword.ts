import { usePreventRemove } from "@react-navigation/native";
// Reset consumes the OTP-issued token; confirmed server invalidation and local cleanup are separate outcomes.
import { changePassword } from "@/api/apis/securityService";
import {
  clearPasswordReset,
  getPasswordReset,
  invalidateResetToken,
} from "@/utils/passwordResetSession";
import { useAuth } from "@/providers/AuthContexProvider";
import { useMutation } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { useAlertDialog } from "./useAlertDialog";
import { getErrorMessage } from "@/utils/errrorHandler";
export function useResetPassword() {
  const { clearInvalidatedSession, user, userToken } = useAuth();
  const account = user?.userId;
  const current = useRef({ account, token: userToken });
  current.current = { account, token: userToken };
  const shown = useRef(false);
  const { showAlert, showError } = useAlertDialog();
  const router = useRouter();
  const lock = useRef(false);
  const confirmed = useRef(false);
  useFocusEffect(useCallback(() => () => invalidateResetToken(), []));
  const cleanup = useCallback(async () => {
    await clearInvalidatedSession(account || null, userToken);
  }, [clearInvalidatedSession, account, userToken]);
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: async ({ newPassword }: { newPassword: string }) => {
      if (!confirmed.current) {
        const flow = getPasswordReset();
        if (!flow?.token)
          throw Error(
            "Your reset session has expired. Verify your email again.",
          );
        await changePassword(flow.token, newPassword);
        if (
          current.current.account !== account ||
          current.current.token !== userToken ||
          (!account && getPasswordReset()?.generation !== flow.generation)
        )
          return { clean: true, stale: true };
        confirmed.current = true;
        clearPasswordReset();
      }
      try {
        await cleanup();
        return { clean: true };
      } catch {
        return { clean: false };
      }
    },
    onError: (error) => {
      if (
        current.current.account !== account ||
        current.current.token !== userToken
      )
        return;
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      if (status === 401 || status === 410) {
        clearPasswordReset();
        showError(getErrorMessage(error), "Verify your email again", () =>
          router.replace("/forgot-password"),
        );
      } else
        showError(
          getErrorMessage(
            error,
            "Password reset could not be confirmed. Your password may already have changed; check Sign In before starting again.",
          ),
        );
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  usePreventRemove(mutation.isPending, () => {});
  const finish = useCallback(
    (result: { clean: boolean }) => {
      router.dismissAll();
      router.replace("/sign-in");
      showAlert({
        type: result.clean ? "success" : "warning",
        title: "Password updated",
        message: result.clean
          ? "Please sign in with your new password."
          : "Password updated. Local session cleanup needs another attempt.",
        confirmText: result.clean ? "OK" : "Retry cleanup",
        onConfirm: result.clean
          ? undefined
          : () => {
              void cleanup().catch((error) =>
                showError(
                  getErrorMessage(error, "Local cleanup is still incomplete."),
                ),
              );
            },
      });
    },
    [router, showAlert, showError, cleanup],
  );
  useEffect(() => {
    if (
      mutation.isSuccess &&
      mutation.data &&
      !("stale" in mutation.data) &&
      !shown.current
    ) {
      shown.current = true;
      finish(mutation.data);
    }
  }, [mutation.isSuccess, mutation.data, finish]);
  return {
    ...mutation,
    mutate: (data: { newPassword: string }) => {
      if (lock.current) return;
      lock.current = true;
      mutation.mutate(data);
    },
  };
}
