// Edits an existing Expense in a responsive sheet; saving is memory-only for now.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import EditNotificationScreen from "@/components/Notification/EditNotificationScreen";
import AlertChannelBadges from "@/components/Transactions/AlertChannelBadges";
import ScalePressable from "@/components/ui/ScalePressable";
import { ExpenseDetailsForm } from "@/components/Transactions/ExpenseDetailsForm";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import { canManageTransactionAlerts } from "@/utils/alert";
import { applyReminderChange, type ReminderSetup } from "@/utils/reminder";
import { usePreventRemove } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import type { ExpenseEntry } from "@/types/Expense";
import type { ExpenseDraft, ExpenseFormErrors } from "@/types/Transaction";
import { expenseEntryToDraft } from "@/utils/expense";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditExpenseSheet({
  entry,
  onClose,
}: {
  entry: ExpenseEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { showError, showAlert } = useAlertDialog();
  const { updateExpense } = useExpensePreview();
  const baseline = useRef<ReminderSetup>(entry.alert ?? { kind: null }).current;
  const [alert, setAlert] = useState(baseline);
  const [editingAlerts, setEditingAlerts] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const { schedule: scheduleManager, cancel: cancelManager } =
    useLayoutSettledCallback(() => setEditingAlerts(true), viewportHeight);
  const closing = useRef(false);
  const [draft, setDraft] = useState(() => expenseEntryToDraft(entry));
  const canManageAlert = canManageTransactionAlerts(
    "expense",
    draft.paymentMethod,
  );
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);
  const savedRef = useRef(false);
  usePreventRemove(editingAlerts, ({ data }) => {
    if (closing.current) navigation.dispatch(data.action);
    else {
      Keyboard.dismiss();
      setEditingAlerts(false);
    }
  });
  const close = () => {
    cancelManager();
    closing.current = true;
    Keyboard.dismiss();
    onClose();
  };
  const changeField = (field: keyof ExpenseDraft, value: string) => {
    if (field === "paymentMethod") cancelManager();
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "paymentMethod" && value === "Cash"
        ? { transactionId: "" }
        : {}),
    }));
    if (
      field === "amount" ||
      field === "date" ||
      field === "category" ||
      field === "name"
    ) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  };
  const persist = () => {
    if (savedRef.current) return;
    try {
      savedRef.current = true;
      const nextAlert: ReminderSetup = canManageAlert ? alert : { kind: null };
      updateExpense(
        entry.id,
        draft,
        JSON.stringify(nextAlert) === JSON.stringify(baseline)
          ? undefined
          : { type: "setup", setup: nextAlert, expected: baseline },
      );
      close();
    } catch (error) {
      savedRef.current = false;
      showError(
        error instanceof Error
          ? error.message
          : "Please retry. Your edits have been kept.",
        "Unable to save Expense",
      );
    }
  };
  const save = () => {
    if (savedRef.current) return;
    const nextErrors = validateExpenseDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setValidationAttempt((attempt) => attempt + 1);
      return;
    }
    if (!canManageAlert && (baseline.kind !== null || alert.kind !== null)) {
      Keyboard.dismiss();
      showAlert({
        type: "warning",
        presentation: "destructive-confirm",
        title: "Remove Credit Card reminders?",
        message:
          "Alerts are available only for Credit Card expenses. Saving this payment method will remove this expense's reminders.",
        showCancel: true,
        confirmText: "Save & Remove Alerts",
        cancelText: "Cancel",
        onConfirm: persist,
      });
    } else persist();
  };
  if (editingAlerts) {
    return (
      <EditNotificationScreen
        title={draft.name || entry.name}
        source="expense"
        original={alert}
        saveLabel="Done"
        onSave={(change) => setAlert(applyReminderChange(alert, change))}
        onClose={() => setEditingAlerts(false)}
      />
    );
  }
  return (
    <View
      className="flex-1 bg-black/50"
      onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Discard expense edits and close"
        onPress={close}
        className="absolute inset-0"
      />
      <KeyboardAvoidingView
        behavior="height"
        className="flex-1"
        pointerEvents="box-none"
        style={{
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
              className="font-PlusJakartaSans-Bold-700 text-base text-primaryBlack"
            >
              Edit Your Expense
            </Text>
            <IncomeIconButton
              appearance="plain"
              iconSize={20}
              icon="close"
              label="Discard expense edits"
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
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Manage Expense alerts"
                onPress={() => {
                  if (Keyboard.isVisible()) {
                    Keyboard.dismiss();
                    scheduleManager(undefined);
                  } else setEditingAlerts(true);
                }}
                className="mt-3 min-h-11 gap-2 rounded-md border border-inputFieldBorder bg-inputField p-3 web:cursor-pointer"
              >
                <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                  Alert Manager
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {alert.kind === null ? (
                    <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                      No alert configured
                    </Text>
                  ) : (
                    <AlertChannelBadges alert={alert} />
                  )}
                </View>
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  Apply alert changes with Save Changes below.
                </Text>
              </ScalePressable>
            )}
            {!canManageAlert &&
              (baseline.kind !== null || alert.kind !== null) && (
                <Text className="mt-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  Saving this payment method will remove this expense&apos;s Credit
                  Card reminders. You will be asked to confirm.
                </Text>
              )}
          </ExpenseDetailsForm>
          <View
            className="bg-white px-4 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 24) }}
          >
            <CommonButton
              size="compact"
              buttonText="Save Changes"
              onPressFunc={save}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
