import CommonButton from "@/components/CommonButton";
import DownloadSkeleton from "./DownloadSkeleton";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useAuth } from "@/providers/AuthContexProvider";
import { exportDetailPdf, type DetailRecord } from "@/utils/detailPdf";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";

export default function DetailPdfButton({
  record,
  disabled = false,
  loading = false,
  onBusy,
}: {
  record: DetailRecord;
  disabled?: boolean;
  loading?: boolean;
  onBusy?: (busy: boolean) => void;
}) {
  const { user, userToken } = useAuth();
  const focused = useIsFocused();
  const { showError, showInfo } = useAlertDialog();
  const current = useRef({
    account: user?.userId,
    token: userToken,
    id: record.entry.id,
    focused,
  });
  current.current = {
    account: user?.userId,
    token: userToken,
    id: record.entry.id,
    focused,
  };
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (lock.current || disabled || loading || !focused || !user?.userId) return;
    lock.current = true;
    setBusy(true);
    onBusy?.(true);
    const owner = current.current;
    const isCurrent = () =>
      mounted.current &&
      current.current.account === owner.account &&
      current.current.token === owner.token &&
      current.current.id === owner.id &&
      current.current.focused;
    const check = () => {
      if (!isCurrent()) throw Error("Export cancelled");
    };
    let stage = "pdf_generation";
    try {
      const result = await exportDetailPdf(
        record,
        user.currency || "USD",
        check,
        (next) => {
          stage = next;
        },
      );
      if (isCurrent() && result === "saved")
        showInfo("Your PDF was saved to the selected folder.", "PDF saved");
    } catch {
      if (__DEV__)
        console.log("[DetailPdfDebug] failed", {
          stage,
          cancelled: !isCurrent(),
        });
      if (isCurrent())
        showError(
          stage === "file_save"
            ? "Couldn't save or share the PDF. Please try again."
            : "Couldn't create the PDF. Please try again.",
          "Could not export details",
        );
    } finally {
      lock.current = false;
      if (mounted.current) {
        setBusy(false);
        onBusy?.(false);
      }
    }
  };
  if (loading && !busy) return <DownloadSkeleton />;
  return (
    <CommonButton
      buttonText={busy ? "Preparing PDF…" : "Download"}
      condition={busy}
      showLoadingIndicator
      disabledCondition1={disabled || !focused || !user?.userId}
      onPressFunc={() => {
        void run();
      }}
    />
  );
}
