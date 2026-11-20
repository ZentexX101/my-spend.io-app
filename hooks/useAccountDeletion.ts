// Email-deletion OTP stays inside this mounted flow; confirmation never repeats a confirmed DELETE for cleanup.
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  sendDeletionOtp,
  verifyDeletionOtp,
  scheduleAccountDeletion,
} from "@/api/apis/securityService";
import { getUserProfile } from "@/api/apis/userService";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useAlertDialog } from "./useAlertDialog";
export function useAccountDeletion(onClose: () => void) {
  const { user, userToken, clearInvalidatedSession } = useAuth();
  const account = user?.userId;
  const email = user?.email || "";
  const owner = useRef(account);
  owner.current = account;
  const mounted = useRef(true);
  const locked = useRef(false);
  const verified = useRef(false);
  const completed = useRef(false);
  const [step, setStep] = useState<"otp" | "confirm">("otp");
  const [otp, setOtp] = useState("");
  const code = useRef("");
  code.current = otp;
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [feedback, setFeedback] = useState("");
  const router = useRouter();
  const { showAlert, showError } = useAlertDialog();
  const active = () => mounted.current && owner.current === account;
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: async (action: "send" | "verify" | "delete") => {
      if (!account || !email) throw Error("Please sign in again.");
      if (action === "send") return sendDeletionOtp(email);
      if (action === "verify") return verifyDeletionOtp(email, code.current);
      if (!verified.current || !/^\d{6}$/.test(code.current))
        throw Error("Verify your deletion code first.");
      if (!completed.current)
        await scheduleAccountDeletion(code.current, account);
      completed.current = true;
      return true;
    },
  });
  const finish = async (confirmed: boolean) => {
    code.current = "";
    if (mounted.current) setOtp("");
    verified.current = false;
    let clean = true;
    try {
      await clearInvalidatedSession(account || null, userToken);
    } catch {
      clean = false;
    }
    if (owner.current && owner.current !== account) return;
    router.dismissAll();
    router.replace("/sign-in");
    showAlert({
      type: confirmed && clean ? "success" : "warning",
      title: confirmed
        ? "Account scheduled for deletion"
        : "Deletion status unconfirmed",
      message:
        (confirmed
          ? "Your account has been scheduled for deletion. Archive processing occurs later; permanent erasure is not guaranteed at exactly 30 days."
          : "The deletion response was lost and current profile data could not prove the result. You have been signed out. Check with support before requesting deletion again.") +
        (clean ? "" : " Local session cleanup needs another attempt."),
      confirmText: clean ? "OK" : "Retry cleanup",
      onConfirm: clean
        ? undefined
        : () => {
            void clearInvalidatedSession(account || null, userToken).catch(
              (error) =>
                showError(
                  getErrorMessage(error, "Local cleanup is still incomplete."),
                ),
            );
          },
    });
  };
  const run = async (action: "send" | "verify" | "delete") => {
    if (locked.current || completed.current) return;
    if (action !== "send" && !/^\d{6}$/.test(code.current)) {
      setFeedback("Enter the full 6-digit code.");
      return;
    }
    locked.current = true;
    setBusy(true);
    setFeedback("");
    if (action === "send") {
      verified.current = false;
      setOtp("");
      code.current = "";
    }
    try {
      await mutation.mutateAsync(action);
      if (!active()) return;
      if (action === "send") {
        setSent(true);
        setFeedback("A verification code has been sent to your email.");
      }
      if (action === "verify") {
        verified.current = true;
        setStep("confirm");
      }
      if (action === "delete") await finish(true);
    } catch (error) {
      if (!active()) return;
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      if (action === "delete" && (!status || status >= 500)) {
        // Sanitized profile strips deletion flags: a 200 here cannot prove deletion failed. Never blindly replay DELETE.
        try {
          await getUserProfile();
        } catch {
          /* A failed read is not proof of deletion either. */
        }
        if (owner.current && owner.current !== account) return;
        completed.current = true;
        await finish(false);
      } else {
        setFeedback(getErrorMessage(error, "Unable to complete this action."));
        if (action === "delete") {
          verified.current = false;
          setOtp("");
          setStep("otp");
        }
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      code.current = "";
      verified.current = false;
    };
  }, []);
  const initialRequest = useRef(false);
  const latestRun = useRef(run);
  latestRun.current = run;
  useEffect(() => {
    if (!initialRequest.current) {
      initialRequest.current = true;
      void latestRun.current("send");
    }
  }, []);
  const initialOwner = useRef(account);
  useEffect(() => {
    if (initialOwner.current !== account) {
      code.current = "";
      verified.current = false;
      setOtp("");
      onClose();
    }
  }, [account, onClose]);
  const close = () => {
    if (locked.current) return;
    code.current = "";
    setOtp("");
    verified.current = false;
    onClose();
  };
  return {
    step,
    otp,
    sent,
    feedback,
    busy,
    locked,
    close,
    setOtp: (value: string) => {
      if (!locked.current) {
        verified.current = false;
        setOtp(value.replace(/\D/g, "").slice(0, 6));
      }
    },
    send: () => run("send"),
    verify: () => run("verify"),
    remove: () => run("delete"),
    back: () => {
      if (!locked.current) {
        verified.current = false;
        setStep("otp");
      }
    },
  };
}
