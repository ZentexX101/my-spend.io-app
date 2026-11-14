// Keeps Loan alert choices and unscheduled reminder drafts across Back and tab changes.
import { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import type { AlertDeliveryKind } from "@/types/Alert";
import type { LoanAlertSetup, LoanSheetStep } from "@/types/Loan";
import { DEFAULT_LOAN_ALERT_MESSAGE } from "@/utils/constants/alert";
import { LOAN_PREVIOUS_STEP } from "@/utils/constants/loan";
import { useState } from "react";

export function useLoanFlow(
  initial?: LoanAlertSetup,
  initialStep: LoanSheetStep = "details",
) {
  const [step, setStep] = useState<LoanSheetStep>(initialStep);
  const [alertKind, setAlertKind] = useState<AlertDeliveryKind | null>(
    initial?.kind ?? null,
  );
  const customAlerts = useCustomAlertDraft(
    DEFAULT_LOAN_ALERT_MESSAGE,
    initial?.custom,
  );
  const goBack = () => setStep((current) => LOAN_PREVIOUS_STEP[current]);
  const emailAlerts = useCustomAlertDraft(
    DEFAULT_LOAN_ALERT_MESSAGE,
    undefined,
    false,
    "email",
  );
  return {
    step,
    setStep,
    alertKind,
    setAlertKind,
    customAlerts,
    emailAlerts,
    goBack,
  };
}
