// Shared row-based manager; Update saves reminders independently of transaction edits.
import { getErrorMessage } from "@/utils/errrorHandler";
import CommonButton from "@/components/CommonButton";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { CustomAlertDraft } from "@/types/Alert";
import type { ReminderChange, ReminderSetup } from "@/utils/reminder";
import type { NotificationSource } from "@/types/Notification";
import { createAlertRow } from "@/utils/alert";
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
  saveLabel = "Update",
}: {
  title: string;
  source: NotificationSource;
  original: ReminderSetup;
  rowId?: string;
  onSave: (change: ReminderChange) => void | Promise<void>;
  onClose: () => void;
  saveLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  const baseline = useRef(original).current;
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
  const selectedRow =
    baseline.kind === "custom"
      ? baseline.custom?.rows.find((row) => row.id === rowId)
      : undefined;
  // Legacy undated Email gets a proposed time; opening/cancelling never saves it.
  const initialDraft = useRef<CustomAlertDraft>(
    baseline.kind === "custom" && baseline.custom
      ? {
          ...baseline.custom,
          rows: selectedRow ? [selectedRow] : baseline.custom.rows,
        }
      : {
          cardLastDigits: "",
          rows:
            baseline.kind === "email"
              ? [
                  {
                    ...createAlertRow("default-email"),
                    message: defaults[source],
                    call: false,
                    sms: false,
                    email: true,
                  },
                ]
              : [],
        },
  ).current;
  const controller = useCustomAlertDraft(
    defaults[source],
    initialDraft,
    !selectedRow,
  );
  const { showError } = useAlertDialog();
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const close = () => {
    if (saving.current) return;
    Keyboard.dismiss();
    onClose();
  };
  const save = async () => {
    if (saving.current) return;
    const savedDraft = baseline.kind === "custom" ? initialDraft : undefined;
    if (controller.draft.rows.length && !controller.validate(savedDraft))
      return;
    try {
      saving.current = true;
      setPending(true);
      if (selectedRow)
        await onSave({
          type: "row",
          row: controller.draft.rows[0],
          expected: selectedRow,
        });
      else
        await onSave({
          type: "setup",
          setup: controller.draft.rows.length
            ? { kind: "custom", custom: controller.draft }
            : { kind: null },
          expected: baseline,
        });
      saving.current = false;
      setPending(false);
      close();
    } catch (error) {
      saving.current = false;
      setPending(false);
      showError(
        getErrorMessage(error, "Please retry. Your changes have been kept."),
        "Unable to update reminders",
      );
    }
  };
  return (
    <KeyboardAvoidingView
      behavior="height"
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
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
      <Text className="px-5 pb-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
        {baseline.kind === "email"
          ? "Choose a date and time for your existing Email alert before updating."
          : "Choose Email or Call/SMS for each reminder. Update saves alerts separately from transaction changes."}
      </Text>
      <CustomAlertForm
        controller={controller}
        messageTemplates={templates[source]}
        allowEmail
        allowAdd={!selectedRow}
        allowDeleteLast={!selectedRow}
        showCardField={!selectedRow}
      />
      <View
        className="gap-2 px-5 pt-2"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        <CommonButton
          condition={pending}
          showLoadingIndicator
          buttonText={saveLabel}
          onPressFunc={save}
        />
        <CommonButton
          condition={pending}
          buttonText="Cancel"
          variant="secondary"
          onPressFunc={close}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
