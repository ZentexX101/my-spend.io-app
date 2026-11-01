// Coordinates the shared responsive Add Transaction sheet and its local drafts.
import CommonButton from "@/components/CommonButton";
import { AddTransactionHeader } from "@/components/Transactions/AddTransactionHeader";
import { ExpenseDetailsForm } from "@/components/Transactions/ExpenseDetailsForm";
import IncomeDetailsForm from "@/components/Transactions/IncomeDetailsForm";
import { TransactionTypeTabs } from "@/components/Transactions/TransactionTypeTabs";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type {
  ExpenseDraft,
  IncomeDraft,
  IncomeFormErrors,
  TransactionType,
} from "@/types/Transaction";
import {
  INITIAL_EXPENSE_DRAFT,
  INITIAL_INCOME_DRAFT,
} from "@/utils/constants/transaction";
import { useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";

interface AddTransactionSheetProps {
  availableHeight: number;
  onClose: () => void;
}

export const AddTransactionSheet = ({
  availableHeight,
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

  const [selectedType, setSelectedType] = useState<TransactionType>("expense");
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft>(
    INITIAL_EXPENSE_DRAFT,
  );
  const [incomeDraft, setIncomeDraft] =
    useState<IncomeDraft>(INITIAL_INCOME_DRAFT);

  const [incomeErrors, setIncomeErrors] = useState<IncomeFormErrors>({});
  const [incomeValidationAttempt, setIncomeValidationAttempt] = useState(0);

  const updateExpenseField = (field: keyof ExpenseDraft, value: string) => {
    setExpenseDraft((currentDraft) => ({
      ...currentDraft,
      [field]: value,
    }));
  };

  const updateIncomeField = (field: keyof IncomeDraft, value: string) => {
    setIncomeDraft((currentDraft) => ({
      ...currentDraft,
      [field]: value,
    }));

    // Match onboarding: clear only the field the user is correcting.
    if (field === "amount" || field === "date" || field === "source") {
      setIncomeErrors((currentErrors) => ({
        ...currentErrors,
        [field]: undefined,
      }));
    }
  };

  const canContinueExpense =
    expenseDraft.name.trim().length > 0 &&
    Number(expenseDraft.amount) > 0 &&
    expenseDraft.category.trim().length > 0;

  // Income validates on Next; the unfinished Expense flow remains unchanged.
  const canContinue =
    selectedType === "income" ||
    (selectedType === "expense" && canContinueExpense);
  const showTemporarySelector = (fieldLabel: string) => {
    showInfo(
      `${fieldLabel} will be connected in the next step.`,
      "Coming next",
    );
  };

  const handleNext = () => {
    if (selectedType === "income") {
      const errors = validateIncomeDraft(incomeDraft);
      setIncomeErrors(errors);

      if (Object.keys(errors).length > 0) {
        setIncomeValidationAttempt((attempt) => attempt + 1);
        return;
      }

      // Temporary until the full-page review checkpoint is connected.
      showInfo(
        "Income details are valid. The review page will be connected next.",
        "Ready to review",
      );
      return;
    }

    showInfo(
      "Expense review will be connected in the next step.",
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
          onSelectType={setSelectedType}
        />
      </View>

      <View style={{ flex: 1, minHeight: 0, marginTop: 16 }}>
        {selectedType === "expense" ? (
          <ExpenseDetailsForm
            draft={expenseDraft}
            onChange={updateExpenseField}
            onSelectField={showTemporarySelector}
          />
        ) : null}

        {selectedType === "income" ? (
          <IncomeDetailsForm
            draft={incomeDraft}
            errors={incomeErrors}
            validationAttempt={incomeValidationAttempt}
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
          <CommonButton
            buttonText="Next"
            condition={!canContinue}
            onPressFunc={handleNext}
          />
        </View>
      ) : null}
    </View>
  );
};
