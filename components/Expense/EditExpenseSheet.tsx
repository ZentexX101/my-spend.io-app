// Edits an existing Expense in a responsive sheet; saving is memory-only for now.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import { ExpenseDetailsForm } from "@/components/Transactions/ExpenseDetailsForm";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useKeyboardOverlap } from "@/hooks/useKeyboardOverlap";
import type { ExpenseEntry } from "@/types/Expense";
import type { ExpenseDraft, ExpenseFormErrors } from "@/types/Transaction";
import { expenseEntryToDraft } from "@/utils/expense";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";
import { useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditExpenseSheet({
  entry,
  onClose,
}: {
  entry: ExpenseEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { containerRef, overlap, measureOverlap } = useKeyboardOverlap();
  const { updateExpense } = useExpensePreview();
  const [availableHeight, setAvailableHeight] = useState(0);
  const [draft, setDraft] = useState(() => expenseEntryToDraft(entry));
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);
  const savedRef = useRef(false);
  const sheetHeight = Math.max(
    0,
    Math.min(
      window.height - Math.max(insets.top + 16, window.height * 0.09),
      (availableHeight || window.height) - insets.top - 8,
    ),
  );
  const close = () => {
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
    if (
      field === "amount" ||
      field === "date" ||
      field === "category" ||
      field === "name"
    ) {
      setErrors((current) => ({ ...current, [field]: undefined }));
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
    savedRef.current = true;
    updateExpense(entry.id, draft);
    close();
  };
  return (
    <View
      ref={containerRef}
      collapsable={false}
      className="flex-1 bg-black/50"
      onLayout={measureOverlap}
      style={{ paddingBottom: overlap }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Discard expense edits and close"
        onPress={close}
        className="absolute inset-0"
      />
      <View
        className="flex-1 justify-end"
        pointerEvents="box-none"
        onLayout={(event) =>
          setAvailableHeight(event.nativeEvent.layout.height)
        }
      >
        <View
          className="self-center overflow-hidden rounded-t-xl border border-inputFieldBorder bg-white"
          style={{ width: window.width - 2, height: sheetHeight }}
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
          />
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
      </View>
    </View>
  );
}
