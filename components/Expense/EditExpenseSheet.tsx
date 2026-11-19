// Expense fields save separately from reminders; changing away from Credit Card confirms removal.
import { getErrorMessage } from "@/utils/errrorHandler";
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertManagerField from "@/components/Transactions/AlertManagerField";
import { useEmbeddedAlertManager } from "@/hooks/useEmbeddedAlertManager";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExpenseDetailsForm } from "@/components/Transactions/ExpenseDetailsForm";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { canManageTransactionAlerts } from "@/utils/alert";
import type { ExpenseEntry } from "@/types/Expense";
import type { ExpenseDraft, ExpenseFormErrors } from "@/types/Transaction";
import { expenseEntryToDraft } from "@/utils/expense";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";
import type { ReminderSetup } from "@/utils/reminder";

export default function EditExpenseSheet({
  entry,
  onClose,
}: {
  entry: ExpenseEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { updateExpense, changeReminder } = useExpensePreview();
  const { showError, showAlert } = useAlertDialog();
  const [draft, setDraft] = useState(() => expenseEntryToDraft(entry));
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);
  const saved = useRef(false);
  const [saving, setSaving] = useState(false);
  const alertManager = useEmbeddedAlertManager({
    source: "expense",
    title: entry.name,
    alert: entry.alert ?? { kind: null },
    onSave: (change) => changeReminder(entry.id, change),
  });
  const canManageAlert = canManageTransactionAlerts(
    "expense",
    draft.paymentMethod,
  );
  const savedCanManage = canManageTransactionAlerts(
    "expense",
    entry.paymentMethod,
  );
  const close = () => {
    if (saved.current) return;
    Keyboard.dismiss();
    onClose();
  };
  const changeField = (field: keyof ExpenseDraft, value: string) => {
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "paymentMethod" && value === "Cash"
        ? { transactionId: "" }
        : {}),
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const persist = async (expected?: ReminderSetup) => {
    if (saved.current) return;
    try {
      saved.current = true;
      setSaving(true);
      await updateExpense(
        entry.id,
        draft,
        expected
          ? { type: "setup", setup: { kind: null }, expected }
          : undefined,
      );
      saved.current = false;
      setSaving(false);
      close();
    } catch (error) {
      saved.current = false;
      setSaving(false);
      showError(
        getErrorMessage(error, "Please retry. Your changes have been kept."),
        "Unable to save Expense",
      );
    }
  };
  const save = () => {
    if (saved.current) return;
    const next = validateExpenseDraft(draft);
    setErrors(next);
    if (Object.keys(next).length) {
      setValidationAttempt((value) => value + 1);
      return;
    }
    if (!canManageAlert && entry.alert?.kind != null) {
      Keyboard.dismiss();
      const expected = entry.alert;
      showAlert({
        type: "warning",
        presentation: "destructive-confirm",
        title: "Remove Credit Card reminders?",
        message:
          "Alerts are available only for Credit Card expenses. Saving this payment method will remove this expense's reminders.",
        showCancel: true,
        confirmText: "Save & Remove Alerts",
        cancelText: "Cancel",
        onConfirm: () => persist(expected),
      });
    } else persist();
  };
  if (alertManager.screen) return alertManager.screen;
  return (
    <View className="flex-1 bg-black/50">
      <Pressable
        className="absolute inset-0"
        accessibilityRole="button"
        accessibilityLabel="Discard Expense edits"
        onPress={close}
      />
      <KeyboardAvoidingView
        behavior="height"
        className="flex-1"
        pointerEvents="box-none"
      >
        <View
          className="flex-1"
          pointerEvents="box-none"
          style={{
            minHeight: 0,
            paddingTop: insets.top + 16,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          }}
        >
          <View
            className="flex-1 overflow-hidden rounded-t-xl border border-inputFieldBorder bg-white"
            style={{ minHeight: 0 }}
          >
            <View className="min-h-[72px] flex-row items-center justify-between px-4 py-2">
              <Text
                accessibilityRole="header"
                className="flex-1 font-PlusJakartaSans-Bold-700 text-base text-primaryBlack"
              >
                Edit Your Expense
              </Text>
              <IncomeIconButton
                appearance="plain"
                icon="close"
                iconSize={20}
                label="Discard Expense edits"
                onPress={close}
              />
            </View>
            <ExpenseDetailsForm
              variant="edit"
              draft={draft}
              errors={errors}
              validationAttempt={validationAttempt}
              onChange={changeField}
            >
              {canManageAlert && (
                <AlertManagerField
                  onOpen={alertManager.open}
                  requiresPaymentSave={!savedCanManage}
                />
              )}
              {!canManageAlert && entry.alert?.kind != null && (
                <Text className="mb-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  Saving this payment method will remove Credit Card reminders
                  after confirmation.
                </Text>
              )}
            </ExpenseDetailsForm>
            <View
              className="bg-white px-4 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 24) }}
            >
              <CommonButton
                size="compact"
                condition={saving}
                showLoadingIndicator
                buttonText="Save Changes"
                onPressFunc={save}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
