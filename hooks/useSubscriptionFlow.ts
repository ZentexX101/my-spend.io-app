// Preserves unscheduled Subscription reminders while moving between local steps.
import { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import type { AlertDeliveryKind } from "@/types/Alert";
import type {
  SubscriptionSheetStep,
  SubscriptionAlertSetup,
} from "@/types/Subscription";
import { DEFAULT_SUBSCRIPTION_ALERT_MESSAGE } from "@/utils/constants/alert";
import { SUBSCRIPTION_PREVIOUS_STEP } from "@/utils/constants/subscription";
import { useState } from "react";

export function useSubscriptionFlow(initial?: SubscriptionAlertSetup) {
  const [step, setStep] = useState<SubscriptionSheetStep>("details");
  const [alertKind, setAlertKind] = useState<AlertDeliveryKind | null>(
    initial?.kind ?? null,
  );
  const customAlerts = useCustomAlertDraft(
    DEFAULT_SUBSCRIPTION_ALERT_MESSAGE,
    initial?.custom,
  );
  const goBack = () =>
    setStep((current) => SUBSCRIPTION_PREVIOUS_STEP[current]);

  const emailAlerts = useCustomAlertDraft(
    DEFAULT_SUBSCRIPTION_ALERT_MESSAGE,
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
