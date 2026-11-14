// Coordinates Product Details, local documents and unscheduled alert setup.
import CommonButton from "@/components/CommonButton";
import ProductDetailsForm from "@/components/Transactions/ProductDetailsForm";
import ProductDocumentsForm from "@/components/Transactions/ProductDocumentsForm";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { useProductFlow } from "@/hooks/useProductFlow";
import type {
  ProductDraft,
  ProductDraftChange,
  ProductFormErrors,
} from "@/types/Product";
import type { AlertDeliveryKind } from "@/types/Alert";
import {
  PREVIEW_CAN_USE_CUSTOM_ALERTS,
  PRODUCT_ALERT_MESSAGE_TEMPLATES,
} from "@/utils/constants/alert";
import {
  isProductCardMethod,
  validateProductDraft,
} from "@/utils/validators/productValidator";
import { useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

const STEP_ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

export default function ProductDetailsStep({
  draft,
  onChange,
  flow,
  onReview,
  isActive = true,
  onPickerOpenChange,
}: {
  draft: ProductDraft;
  onChange: ProductDraftChange;
  flow: ReturnType<typeof useProductFlow>;
  onReview: (kind: AlertDeliveryKind | null) => void;
  isActive?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);
  const busy = flow.picking !== null;

  const updateField: ProductDraftChange = (field, value) => {
    onChange(field, value);
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const openReview = (kind: AlertDeliveryKind | null = flow.alertKind) => {
    Keyboard.dismiss();
    onReview(kind);
  };
  const handleNext = () => {
    if (busy) return;

    if (flow.step === "details") {
      const nextErrors = validateProductDraft(draft);
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length) {
        setValidationAttempt((attempt) => attempt + 1);
        return;
      }

      Keyboard.dismiss();
      flow.setStep("documents");
      return;
    }

    if (flow.step === "documents") {
      flow.setStep("alert-selection");
      return;
    }

    if (flow.step === "alert-selection") {
      if (flow.alertKind === null) {
        openReview();
        return;
      }

      if (flow.alertKind === "custom" && !PREVIEW_CAN_USE_CUSTOM_ALERTS) {
        showInfo("Subscription selection will be connected later.", "Get Pro");
        return;
      }

      flow.customAlerts.updateCard(
        isProductCardMethod(draft.paymentMethod) ? draft.cardLastDigits : "",
      );
      flow.setStep("alert-config");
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
  const handleSkip = () => {
    if (busy) return;

    if (flow.step === "documents") {
      flow.setStep("alert-selection");
    } else {
      openReview(null);
    }
  };

  return (
    <View className="flex-1">
      <Animated.View key={flow.step} entering={STEP_ENTER} className="flex-1">
        {flow.step === "details" && (
          <ProductDetailsForm
            draft={draft}
            errors={errors}
            validationAttempt={validationAttempt}
            onChange={updateField}
            isActive={isActive}
            onPickerOpenChange={onPickerOpenChange}
          />
        )}

        {flow.step === "documents" && <ProductDocumentsForm flow={flow} />}

        {flow.step === "alert-selection" && (
          <AlertMethodSelection
            selectedKind={flow.alertKind}
            canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
            onSelect={flow.setAlertKind}
            onUpgrade={() =>
              showInfo(
                "Subscription selection will be connected later.",
                "Get Pro",
              )
            }
          />
        )}

        {flow.step === "alert-config" && (
          <CustomAlertForm
            key={flow.alertKind}
            controller={
              flow.alertKind === "email" ? flow.emailAlerts : flow.customAlerts
            }
            emailOnly={flow.alertKind === "email"}
            allowEmail={flow.alertKind === "custom"}
            messageTemplates={PRODUCT_ALERT_MESSAGE_TEMPLATES}
            showCardField={
              flow.alertKind === "custom" &&
              isProductCardMethod(draft.paymentMethod)
            }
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
                condition={busy}
                onPressFunc={() => {
                  Keyboard.dismiss();
                  flow.goBack();
                }}
              />
            </View>
          )}

          <View className="flex-1">
            <CommonButton
              buttonText="Next"
              condition={busy}
              onPressFunc={handleNext}
            />
          </View>
        </View>

        {flow.step !== "details" && (
          <ScalePressable
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Skip Product ${flow.step}`}
            onPress={handleSkip}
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
