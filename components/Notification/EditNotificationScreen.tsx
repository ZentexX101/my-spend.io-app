// Edits a private reminder draft using the existing keyboard-safe alert form/pickers.
import CommonButton from "@/components/CommonButton";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import ScalePressable from "@/components/ui/ScalePressable";
import { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { AlertDeliveryKind, CustomAlertDraft } from "@/types/Alert";
import type { ReminderChange, ReminderSetup } from "@/utils/reminder";
import type { NotificationSource } from "@/types/Notification";
import {
  DEFAULT_CARD_ALERT_MESSAGE,
  DEFAULT_WARRANTY_ALERT_MESSAGE,
  DEFAULT_LOAN_ALERT_MESSAGE,
  DEFAULT_SUBSCRIPTION_ALERT_MESSAGE,
  EXPENSE_ALERT_MESSAGE_TEMPLATES,
  PRODUCT_ALERT_MESSAGE_TEMPLATES,
  LOAN_ALERT_MESSAGE_TEMPLATES,
  SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES,
} from "@/utils/constants/alert";
import { useRef, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditNotificationScreen({
  title,
  source,
  original,
  rowId,
  onSave,
  onClose,
  saveLabel = "Save Changes",
}: {
  title: string;
  source: NotificationSource;
  original: ReminderSetup;
  rowId?: string;
  onSave: (change: ReminderChange) => void;
  onClose: () => void;
  saveLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  // Freeze the starting snapshot: live parent changes must not silently reseed edits.
  const baseline = useRef(original).current;
  const selectedRow =
    baseline.kind === "custom"
      ? baseline.custom?.rows.find((row) => row.id === rowId)
      : undefined;
  const initialDraft: CustomAlertDraft | undefined =
    baseline.kind === "custom" && baseline.custom
      ? {
          ...baseline.custom,
          rows: selectedRow ? [selectedRow] : baseline.custom.rows,
        }
      : undefined;
  const defaults = {
    expense: DEFAULT_CARD_ALERT_MESSAGE,
    product: DEFAULT_WARRANTY_ALERT_MESSAGE,
    loan: DEFAULT_LOAN_ALERT_MESSAGE,
    subscription: DEFAULT_SUBSCRIPTION_ALERT_MESSAGE,
  };
  const templates = {
    expense: EXPENSE_ALERT_MESSAGE_TEMPLATES,
    product: PRODUCT_ALERT_MESSAGE_TEMPLATES,
    loan: LOAN_ALERT_MESSAGE_TEMPLATES,
    subscription: SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES,
  };
  const controller = useCustomAlertDraft(defaults[source], initialDraft);
  const [kind, setKind] = useState<AlertDeliveryKind | null>(baseline.kind);
  const { showError } = useAlertDialog();
  const saving = useRef(false);
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  const save = () => {
    if (saving.current) return;
    if (kind === "custom" && !controller.validate(initialDraft)) return;
    try {
      saving.current = true;
      if (selectedRow)
        onSave({
          type: "row",
          row: controller.draft.rows[0],
          expected: selectedRow,
        });
      else
        onSave({
          type: "setup",
          setup: {
            kind,
            ...(kind === "custom" ? { custom: controller.draft } : {}),
          },
          expected: baseline,
        });
      close();
    } catch (error) {
      saving.current = false;
      showError(
        error instanceof Error
          ? error.message
          : "Unable to save. Your draft has been kept.",
        "Unable to update reminder",
      );
    }
  };

  return (
    <KeyboardAvoidingView
      behavior="height"
      style={{
        flex: 1,
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
      className="bg-white"
    >
      <IncomePageHeader
        title={selectedRow ? "Edit Your Alert" : "Alert Manager"}
        onBack={close}
      />
      <Text
        numberOfLines={2}
        className="px-5 py-3 font-PlusJakartaSans-medium-500 text-sm text-primaryBlack"
      >
        {title}
      </Text>
      {!selectedRow && (
        <View className="px-5 pb-3">
          <AlertMethodSelection
            embedded
            selectedKind={kind}
            canUseCustomAlerts
            onSelect={(value) => {
              Keyboard.dismiss();
              setKind(value);
            }}
            onUpgrade={() => {}}
          />
          <ScalePressable
            accessibilityRole="radio"
            accessibilityState={{ checked: kind === null }}
            onPress={() => {
              Keyboard.dismiss();
              setKind(null);
            }}
            className="min-h-11 justify-center web:cursor-pointer"
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
              No alert
            </Text>
          </ScalePressable>
        </View>
      )}
      {kind === "custom" ? (
        <CustomAlertForm
          controller={controller}
          messageTemplates={templates[source]}
          allowAdd={!selectedRow}
          showCardField={!selectedRow}
        />
      ) : (
        <View className="flex-1 px-5">
          <Text className="font-PlusJakartaSans-Regular text-sm text-primaryGray">
            {kind === "email"
              ? "Default Email Alert. Delivery timing will come from the backend."
              : "No reminder will be configured for this item."}
          </Text>
        </View>
      )}
      <View
        className="gap-2 px-5 pt-2"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        <CommonButton buttonText={saveLabel} onPressFunc={save} />
        <CommonButton
          buttonText="Cancel"
          variant="secondary"
          onPressFunc={close}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
