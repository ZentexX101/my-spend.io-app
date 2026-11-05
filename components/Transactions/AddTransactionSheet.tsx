// Coordinates the shared responsive Add Transaction sheet and its local drafts.
import CommonButton from "@/components/CommonButton";
import { AddTransactionHeader } from "@/components/Transactions/AddTransactionHeader";
import { ExpenseDetailsForm } from "@/components/Transactions/ExpenseDetailsForm";
import IncomeDetailsForm from "@/components/Transactions/IncomeDetailsForm";
import { TransactionTypeTabs } from "@/components/Transactions/TransactionTypeTabs";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type {
  ExpenseDraft,
  ExpenseFormErrors,
  IncomeDraft,
  IncomeFormErrors,
  TransactionType,
} from "@/types/Transaction";
import { INITIAL_EXPENSE_DRAFT } from "@/utils/constants/transaction";
import { useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";

interface AddTransactionSheetProps {
  availableHeight: number;
  selectedType: TransactionType;
  incomeDraft: IncomeDraft;
  isReviewOpen: boolean;
  onSelectType: (type: TransactionType) => void;
  onChangeIncome: (field: keyof IncomeDraft, value: string) => void;
  onReviewIncome: () => void;
  onClose: () => void;
}

export const AddTransactionSheet = ({
  availableHeight,
  selectedType,
  incomeDraft,
  isReviewOpen,
  onSelectType,
  onChangeIncome,
  onReviewIncome,
  onClose,
}: AddTransactionSheetProps) => {
  const { top, bottom } = useSafeAreaInsets();
  const { height: viewportHeight, width: viewportWidth } =
    useWindowDimensions();
  const { showInfo } = useAlertDialog();

  const topClearance = Math.max(top + 16, viewportHeight * 0.07);
  const visibleHeight = availableHeight || viewportHeight;

  // Keeps a safe top clearance while allowing the sheet to shrink above the keyboard.
  const sheetHeight = Math.min(
    viewportHeight - topClearance,
    Math.max(visibleHeight - top - 8, 0),
  );

  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft>(
    INITIAL_EXPENSE_DRAFT,
  );

  const [incomeErrors, setIncomeErrors] = useState<IncomeFormErrors>({});
  const [incomeValidationAttempt, setIncomeValidationAttempt] = useState(0);
  const [expenseErrors, setExpenseErrors] = useState<ExpenseFormErrors>({});
  const [expenseValidationAttempt, setExpenseValidationAttempt] = useState(0);

  const updateExpenseField = (field: keyof ExpenseDraft, value: string) => {
    setExpenseDraft((currentDraft) => ({
      ...currentDraft,
      [field]: value,
      // Cash has no digital reference; clear it when switching payment methods.
      ...(field === "paymentMethod" && value === "Cash"
        ? { transactionId: "" }
        : {}),
    }));
    if (
      field === "name" ||
      field === "amount" ||
      field === "date" ||
      field === "category"
    ) {
      setExpenseErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const updateIncomeField = (field: keyof IncomeDraft, value: string) => {
    onChangeIncome(field, value);

    if (field === "amount" || field === "date" || field === "source") {
      setIncomeErrors((currentErrors) => ({
        ...currentErrors,
        [field]: undefined,
      }));
    }
  };

  const handleNext = () => {
    if (selectedType === "income") {
      const errors = validateIncomeDraft(incomeDraft);
      setIncomeErrors(errors);

      if (Object.keys(errors).length > 0) {
        setIncomeValidationAttempt((attempt) => attempt + 1);
        return;
      }

      onReviewIncome();
      return;
    }

    const errors = validateExpenseDraft(expenseDraft);
    setExpenseErrors(errors);
    if (Object.keys(errors).length > 0) {
      setExpenseValidationAttempt((attempt) => attempt + 1);
      return;
    }

    // Do not pretend to save or skip the office Credit Card reminder branch.
    showInfo(
      expenseDraft.paymentMethod === "Credit Card"
        ? "Credit Card reminder setup and Expense review will be connected in a later checkpoint. Nothing saved."
        : "Expense review will be connected in a later checkpoint. Nothing saved.",
      "Coming next",
    );
  };

  const isImplementedType =
    selectedType === "expense" || selectedType === "income";

  return (
    <View
      className="overflow-hidden border border-inputFieldBorder bg-white"
      style={{
        width: viewportWidth - 2,
        height: sheetHeight,
        alignSelf: "center",
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
      }}
    >
      <AddTransactionHeader onClose={onClose} />

      <View style={{ height: 36, marginTop: 16 }}>
        <TransactionTypeTabs
          selectedType={selectedType}
          onSelectType={onSelectType}
        />
      </View>

      <View style={{ flex: 1, minHeight: 0, marginTop: 16 }}>
        {selectedType === "expense" ? (
          <ExpenseDetailsForm
            draft={expenseDraft}
            errors={expenseErrors}
            validationAttempt={expenseValidationAttempt}
            isActive={!isReviewOpen}
            onChange={updateExpenseField}
          />
        ) : null}

        {selectedType === "income" ? (
          <IncomeDetailsForm
            draft={incomeDraft}
            errors={incomeErrors}
            validationAttempt={incomeValidationAttempt}
            isActive={!isReviewOpen}
            onChange={updateIncomeField}
          />
        ) : null}

        {!isImplementedType ? (
          <View className="flex-1 px-5 pt-4">
            <Text className="text-center font-PlusJakartaSans-Regular text-primaryGray">
              {selectedType} form will be connected next.
            </Text>
          </View>
        ) : null}
      </View>

      {isImplementedType ? (
        <View
          className="bg-white px-5 pt-3"
          style={{ paddingBottom: Math.max(bottom, 24) }}
        >
          <CommonButton buttonText="Next" onPressFunc={handleNext} />
        </View>
      ) : null}
    </View>
  );
};
