// Coordinates Loan details and shared Alert Manager before the parent's Review.
import CommonButton from "@/components/CommonButton";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import LoanDetailsForm from "@/components/Transactions/LoanDetailsForm";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { useLoanFlow } from "@/hooks/useLoanFlow";
import type { LoanDraft, LoanDraftChange } from "@/types/Loan";
import type { AlertDeliveryKind } from "@/types/Alert";
import { getAlertSelectionTarget } from "@/utils/alert";
import {
  LOAN_ALERT_MESSAGE_TEMPLATES,
  PREVIEW_CAN_USE_CUSTOM_ALERTS,
} from "@/utils/constants/alert";
import { Keyboard, Text, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

export default function LoanDetailsStep({
  draft,
  onChange,
  flow,
  isActive,
  onPickerOpenChange,
  onReview,
}: {
  draft: LoanDraft;
  onChange: LoanDraftChange;
  flow: ReturnType<typeof useLoanFlow>;
  isActive: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  onReview: (kind: AlertDeliveryKind | null) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const upgrade = () =>
    showInfo(
      "Custom SMS/Call alerts require an eligible plan. Plan selection will be connected later.",
      "Get Pro",
    );
  const openReview = (skipped = false) => {
    if (!isActive) return;
    Keyboard.dismiss();
    // Skip deliberately bypasses unfinished reminders without deleting the draft.
    onReview(skipped ? null : flow.alertKind);
  };
  const next = () => {
    if (!isActive) return;
    if (flow.step === "alert-selection") {
      const target = getAlertSelectionTarget(
        flow.alertKind,
        PREVIEW_CAN_USE_CUSTOM_ALERTS,
      );
      if (target === "upgrade") upgrade();
      else if (target === "custom-config" || target === "email-config") {
        Keyboard.dismiss();
        flow.setStep("alert-config");
      } else openReview();
    } else if (
      (flow.alertKind === "email"
        ? flow.emailAlerts
        : flow.customAlerts
      ).validate()
    )
      openReview();
  };

  // Details owns its existing validated Next/footer; do not nest a second scroll body.
  if (flow.step === "details")
    return (
      <LoanDetailsForm
        draft={draft}
        onChange={onChange}
        isActive={isActive}
        onPickerOpenChange={onPickerOpenChange}
        onNext={() => flow.setStep("alert-selection")}
      />
    );

  return (
    <View className="flex-1">
      <Animated.View key={flow.step} entering={ENTER} className="flex-1">
        {flow.step === "alert-selection" ? (
          <AlertMethodSelection
            selectedKind={flow.alertKind}
            onSelect={flow.setAlertKind}
            canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
            onUpgrade={upgrade}
          />
        ) : isActive ? (
          <CustomAlertForm
            key={flow.alertKind}
            controller={
              flow.alertKind === "email" ? flow.emailAlerts : flow.customAlerts
            }
            emailOnly={flow.alertKind === "email"}
            allowEmail={flow.alertKind === "custom"}
            showCardField={flow.alertKind === "custom"}
            messageTemplates={LOAN_ALERT_MESSAGE_TEMPLATES}
          />
        ) : null}
      </Animated.View>
      <View
        className="bg-white px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 24) }}
      >
        <View className="flex-row gap-3">
          <View className="flex-1">
            <CommonButton
              buttonText="Back"
              variant="secondary"
              onPressFunc={() => {
                Keyboard.dismiss();
                flow.goBack();
              }}
            />
          </View>
          <View className="flex-1">
            <CommonButton buttonText="Next" onPressFunc={next} />
          </View>
        </View>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Skip Loan alert setup"
          onPress={() => openReview(true)}
          className="mt-2 min-h-11 items-center justify-center web:cursor-pointer"
        >
          <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack underline">
            Skip
          </Text>
        </ScalePressable>
      </View>
    </View>
  );
}
