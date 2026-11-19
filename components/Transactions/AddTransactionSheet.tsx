// Coordinates transaction drafts, validation and swipeable details pages.
import CommonButton from "@/components/CommonButton";
import { TRANSACTION_TYPES } from "@/utils/constants/transaction";
import ProductDetailsStep from "@/components/Transactions/ProductDetailsStep";
import SubscriptionDetailsStep from "@/components/Transactions/SubscriptionDetailsStep";
import LoanDetailsStep from "@/components/Transactions/LoanDetailsStep";
import type { useLoanFlow } from "@/hooks/useLoanFlow";
import type { LoanDraft, LoanDraftChange } from "@/types/Loan";
import type { useSubscriptionFlow } from "@/hooks/useSubscriptionFlow";
import type {
  SubscriptionDraft,
  SubscriptionDraftChange,
} from "@/types/Subscription";
import TransactionFormPager from "@/components/Transactions/TransactionFormPager";
import { AddTransactionHeader } from "@/components/Transactions/AddTransactionHeader";
import { ExpenseDetailsForm } from "@/components/Transactions/ExpenseDetailsForm";
import IncomeDetailsForm from "@/components/Transactions/IncomeDetailsForm";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import { buildAddReminderSetup } from "@/utils/reminder";
import { TransactionTypeTabs } from "@/components/Transactions/TransactionTypeTabs";
import ScalePressable from "@/components/ui/ScalePressable";
import { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { useProductFlow } from "@/hooks/useProductFlow";
import type { ProductDraft, ProductDraftChange } from "@/types/Product";
import type { AlertDeliveryKind } from "@/types/Alert";
import type { ExpenseSheetStep, ExpenseAlertSetup } from "@/types/Expense";
import type {
  ExpenseDraft,
  ExpenseFormErrors,
  IncomeDraft,
  IncomeFormErrors,
  TransactionType,
} from "@/types/Transaction";
import { PREVIEW_CAN_USE_CUSTOM_ALERTS } from "@/utils/constants/alert";
import {
  canManageTransactionAlerts,
  getAlertSelectionTarget,
} from "@/utils/alert";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";
import { useState } from "react";
import { Keyboard, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSharedValue } from "react-native-reanimated";

interface AddTransactionSheetProps {
  expenseDocuments?: ReturnType<typeof useProductFlow>;
  loanDraft: LoanDraft;
  onChangeLoan: LoanDraftChange;
  loanFlow: ReturnType<typeof useLoanFlow>;
  onReviewLoan: (kind: AlertDeliveryKind | null) => void;
  subscriptionDraft: SubscriptionDraft;
  onChangeSubscription: SubscriptionDraftChange;
  subscriptionFlow: ReturnType<typeof useSubscriptionFlow>;
  onReviewSubscription: (kind: AlertDeliveryKind | null) => void;
  selectedType: TransactionType;
  incomeDraft: IncomeDraft;
  expenseDraft: ExpenseDraft;
  onChangeExpense: (field: keyof ExpenseDraft, value: string) => void;
  onReviewExpense: (alert: ExpenseAlertSetup) => void;
  isReviewOpen: boolean;
  expenseStep: ExpenseSheetStep;
  onChangeExpenseStep: (step: ExpenseSheetStep) => void;
  onSelectType: (type: TransactionType) => void;
  onChangeIncome: (field: keyof IncomeDraft, value: string) => void;
  onReviewIncome: () => void;
  onClose: () => void;
  productDraft: ProductDraft;
  onChangeProduct: ProductDraftChange;
  productFlow: ReturnType<typeof useProductFlow>;
  onReviewProduct: (kind: AlertDeliveryKind | null) => void;
}

export const AddTransactionSheet = ({
  expenseDocuments,
  loanDraft,
  onChangeLoan,
  loanFlow,
  onReviewLoan,
  selectedType,
  incomeDraft,
  expenseDraft,
  onChangeExpense,
  onReviewExpense,
  isReviewOpen,
  expenseStep,
  onChangeExpenseStep,
  onSelectType,
  onChangeIncome,
  onReviewIncome,
  onClose,
  productDraft,
  onChangeProduct,
  productFlow,
  onReviewProduct,
  subscriptionDraft,
  onChangeSubscription,
  subscriptionFlow,
  onReviewSubscription,
}: AddTransactionSheetProps) => {
  const { bottom } = useSafeAreaInsets();
  const { width: viewportWidth } = useWindowDimensions();
  const { showInfo } = useAlertDialog();
  const pageProgress = useSharedValue(
    TRANSACTION_TYPES.findIndex((type) => type.value === selectedType),
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [incomeErrors, setIncomeErrors] = useState<IncomeFormErrors>({});
  const [incomeValidationAttempt, setIncomeValidationAttempt] = useState(0);
  const [expenseErrors, setExpenseErrors] = useState<ExpenseFormErrors>({});
  const [expenseValidationAttempt, setExpenseValidationAttempt] = useState(0);
  const [alertKind, setAlertKind] = useState<AlertDeliveryKind | null>(null);
  const customAlerts = useCustomAlertDraft();
  const emailAlerts = useCustomAlertDraft(undefined, undefined, false, "email");

  const isAlertSelection =
    selectedType === "expense" && expenseStep === "alert-selection";
  const isAlertConfig =
    selectedType === "expense" && expenseStep === "alert-config";

  const canSwipe =
    !isReviewOpen &&
    !pickerOpen &&
    (selectedType !== "expense" || expenseStep === "details") &&
    (selectedType !== "product" || productFlow.step === "details") &&
    (selectedType !== "subscription" || subscriptionFlow.step === "details") &&
    (selectedType !== "loan" || loanFlow.step === "details");

  const selectType = (type: TransactionType) => {
    if (type === selectedType) return;

    setPickerOpen(false);
    onSelectType(type);
  };

  const openExpenseReview = (alert: ExpenseAlertSetup = { kind: null }) => {
    Keyboard.dismiss();
    onReviewExpense(alert);
  };

  const updateExpenseField = (field: keyof ExpenseDraft, value: string) => {
    onChangeExpense(field, value);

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
      setIncomeErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const handleNext = () => {
    if (isAlertConfig) {
      if ((alertKind === "email" ? emailAlerts : customAlerts).validate()) {
        openExpenseReview(
          buildAddReminderSetup(
            alertKind,
            customAlerts.draft,
            emailAlerts.draft,
          ),
        );
      }
      return;
    }

    if (isAlertSelection) {
      const target = getAlertSelectionTarget(
        alertKind,
        PREVIEW_CAN_USE_CUSTOM_ALERTS,
      );

      if (target === "upgrade") {
        showInfo(
          "Custom SMS/Call alerts require an eligible plan. Subscription selection will be connected later.",
          "Get Pro",
        );
        return;
      }

      if (target === "review") {
        openExpenseReview();
        return;
      }

      if (target === "custom-config" || target === "email-config") {
        onChangeExpenseStep("alert-config");
        return;
      }

      return;
    }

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

    Keyboard.dismiss();

    if (canManageTransactionAlerts("expense", expenseDraft.paymentMethod)) {
      onChangeExpenseStep("alert-selection");
    } else {
      openExpenseReview();
    }
  };

  const renderFinancialFooter = (type: TransactionType) => {
    const alertStep = type === "expense" && expenseStep !== "details";

    return (
      <View
        className="bg-white px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 24) }}
      >
        {alertStep ? (
          <>
            <View className="flex-row gap-3">
              <View className="flex-1">
                <CommonButton
                  size="compact"
                  variant="secondary"
                  buttonText="Back"
                  onPressFunc={() => {
                    Keyboard.dismiss();
                    onChangeExpenseStep(
                      expenseStep === "alert-config"
                        ? "alert-selection"
                        : "details",
                    );
                  }}
                />
              </View>
              <View className="flex-1">
                <CommonButton
                  size="compact"
                  buttonText="Next"
                  onPressFunc={handleNext}
                />
              </View>
            </View>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Skip alert setup"
              className="mt-3 min-h-11 items-center justify-center web:cursor-pointer"
              onPress={() => openExpenseReview()}
            >
              <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack underline">
                Skip
              </Text>
            </ScalePressable>
          </>
        ) : (
          <CommonButton buttonText="Next" onPressFunc={handleNext} />
        )}
      </View>
    );
  };

  const renderPage = (type: TransactionType, isActive: boolean) => {
    const formActive = isActive && !isReviewOpen;
    const reportPicker = formActive ? setPickerOpen : undefined;

    if (type === "product") {
      return (
        <ProductDetailsStep
          draft={productDraft}
          onChange={onChangeProduct}
          flow={productFlow}
          onReview={onReviewProduct}
          isActive={formActive}
          onPickerOpenChange={reportPicker}
        />
      );
    }

    if (type === "subscription") {
      return (
        <SubscriptionDetailsStep
          draft={subscriptionDraft}
          onChange={onChangeSubscription}
          flow={subscriptionFlow}
          onReview={onReviewSubscription}
          isActive={formActive}
          onPickerOpenChange={reportPicker}
        />
      );
    }

    if (type === "loan") {
      return (
        <LoanDetailsStep
          draft={loanDraft}
          onChange={onChangeLoan}
          flow={loanFlow}
          onReview={onReviewLoan}
          isActive={formActive}
          onPickerOpenChange={reportPicker}
        />
      );
    }

    return (
      <View className="flex-1">
        <View className="flex-1">
          {type === "income" ? (
            <IncomeDetailsForm
              draft={incomeDraft}
              errors={incomeErrors}
              validationAttempt={incomeValidationAttempt}
              isActive={formActive}
              onChange={updateIncomeField}
              onPickerOpenChange={reportPicker}
            />
          ) : expenseStep === "details" ? (
            <ExpenseDetailsForm
              attachmentFlow={expenseDocuments}
              draft={expenseDraft}
              errors={expenseErrors}
              validationAttempt={expenseValidationAttempt}
              isActive={formActive}
              onChange={updateExpenseField}
              onPickerOpenChange={reportPicker}
            />
          ) : expenseStep === "alert-selection" ? (
            <AlertMethodSelection
              selectedKind={alertKind}
              canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
              onSelect={setAlertKind}
              onUpgrade={() =>
                showInfo(
                  "Preview only: Custom SMS/Call alerts require an eligible plan. Subscription selection will be connected later.",
                  "Get Pro",
                )
              }
            />
          ) : (
            <CustomAlertForm
              key={alertKind}
              controller={alertKind === "email" ? emailAlerts : customAlerts}
              emailOnly={alertKind === "email"}
              allowEmail={alertKind === "custom"}
              showCardField={alertKind === "custom"}
            />
          )}
        </View>

        {renderFinancialFooter(type)}
      </View>
    );
  };

  return (
    <View
      className="overflow-hidden border border-inputFieldBorder bg-white"
      style={{
        flex: 1,
        minHeight: 0,
        width: viewportWidth - 2,
        alignSelf: "center",
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
      }}
    >
      <AddTransactionHeader onClose={onClose} />

      <View style={{ height: 44, marginTop: 8 }}>
        <TransactionTypeTabs
          selectedType={selectedType}
          pageProgress={pageProgress}
          onSelectType={selectType}
        />
      </View>

      <View style={{ flex: 1, minHeight: 0, marginTop: 16 }}>
        <TransactionFormPager
          selectedType={selectedType}
          enabled={canSwipe}
          pageProgress={pageProgress}
          onSelectType={selectType}
          renderPage={renderPage}
        />
      </View>
    </View>
  );
};
