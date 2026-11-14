// Coordinates validated details and shared Alert Manager before the parent Review.
import CommonButton from "@/components/CommonButton";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import SubscriptionDetailsForm from "@/components/Transactions/SubscriptionDetailsForm";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { useSubscriptionFlow } from "@/hooks/useSubscriptionFlow";
import type { AlertDeliveryKind } from "@/types/Alert";
import type {
  SubscriptionDraft,
  SubscriptionDraftChange,
  SubscriptionFormErrors,
} from "@/types/Subscription";
import { getAlertSelectionTarget } from "@/utils/alert";
import {
  PREVIEW_CAN_USE_CUSTOM_ALERTS,
  SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES,
} from "@/utils/constants/alert";
import { validateSubscriptionDraft } from "@/utils/validators/subscriptionValidator";
import { useState } from "react";
import { Keyboard, Text, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const STEP_ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

export default function SubscriptionDetailsStep({
  draft,
  onChange,
  flow,
  isActive,
  onPickerOpenChange,
  onReview,
}: {
  draft: SubscriptionDraft;
  onChange: SubscriptionDraftChange;
  flow: ReturnType<typeof useSubscriptionFlow>;
  isActive: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  onReview: (kind: AlertDeliveryKind | null) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const [errors, setErrors] = useState<SubscriptionFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);

  const updateField: SubscriptionDraftChange = (field, value) => {
    onChange(field, value);
    setErrors((current) =>
      field === "paymentMethod"
        ? { ...current, cardLastDigits: undefined }
        : { ...current, [field]: undefined },
    );
  };
  const showUpgrade = () =>
    showInfo(
      "Custom SMS/Call alerts require an eligible plan. Plan selection will be connected later.",
      "Get Pro",
    );
  const openReview = (skipped = false) => {
    Keyboard.dismiss();
    // Skip excludes alerts from Review without destroying the editable configuration.
    onReview(skipped ? null : flow.alertKind);
  };
  const handleNext = () => {
    if (!isActive) return;
    if (flow.step === "details") {
      const nextErrors = validateSubscriptionDraft(draft);
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length) {
        setValidationAttempt((attempt) => attempt + 1);
        return;
      }
      Keyboard.dismiss();
      flow.setStep("alert-selection");
      return;
    }
    if (flow.step === "alert-selection") {
      const target = getAlertSelectionTarget(
        flow.alertKind,
        PREVIEW_CAN_USE_CUSTOM_ALERTS,
      );
      if (target === "upgrade") {
        showUpgrade();
        return;
      }
      if (target === "custom-config" || target === "email-config") {
        // The main form owns the only card reference; don't create a second editable copy.
        flow.customAlerts.updateCard(
          draft.paymentMethod === "Credit Card" ? draft.cardLastDigits : "",
        );
        Keyboard.dismiss();
        flow.setStep("alert-config");
      } else openReview();
      return;
    }
    if (
      (flow.alertKind === "email"
        ? flow.emailAlerts
        : flow.customAlerts
      ).validate()
    )
      openReview();
  };

  return (
    <View className="flex-1">
      <Animated.View key={flow.step} entering={STEP_ENTER} className="flex-1">
        {flow.step === "details" && (
          <SubscriptionDetailsForm
            draft={draft}
            onChange={updateField}
            errors={errors}
            validationAttempt={validationAttempt}
            isActive={isActive}
            onPickerOpenChange={onPickerOpenChange}
          />
        )}
        {flow.step === "alert-selection" && (
          <AlertMethodSelection
            selectedKind={flow.alertKind}
            canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
            onSelect={flow.setAlertKind}
            onUpgrade={showUpgrade}
          />
        )}
        {flow.step === "alert-config" && isActive && (
          <CustomAlertForm
            key={flow.alertKind}
            controller={
              flow.alertKind === "email" ? flow.emailAlerts : flow.customAlerts
            }
            emailOnly={flow.alertKind === "email"}
            allowEmail={flow.alertKind === "custom"}
            messageTemplates={SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES}
            showCardField={false}
          />
        )}
      </Animated.View>
      <View
        className="bg-white px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 24) }}
      >
        <View className="flex-row gap-3">
          {flow.step !== "details" && (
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
          )}
          <View className="flex-1">
            <CommonButton buttonText="Next" onPressFunc={handleNext} />
          </View>
        </View>
        {flow.step !== "details" && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Skip Subscription alert setup"
            onPress={() => openReview(true)}
            className="mt-2 min-h-11 items-center justify-center web:cursor-pointer"
          >
            <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack underline">
              Skip
            </Text>
          </ScalePressable>
        )}
      </View>
    </View>
  );
}
