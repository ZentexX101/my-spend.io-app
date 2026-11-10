// Owns transaction drafts, reviews and session saving.
// A single keyboard-aware container controls the sheet's available space.
import { AddTransactionSheet } from "@/components/Transactions/AddTransactionSheet";
import ExpenseReview from "@/components/Transactions/ExpenseReview";
import IncomeReview from "@/components/Transactions/IncomeReview";
import ProductReview from "@/components/Transactions/ProductReview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useProductFlow } from "@/hooks/useProductFlow";
import { useProductPreview } from "@/hooks/useProductPreview";
import type { AlertDeliveryKind } from "@/types/Alert";
import type { ExpenseAlertSetup, ExpenseSheetStep } from "@/types/Expense";
import type { ProductDraftChange } from "@/types/Product";
import type {
  ExpenseDraft,
  IncomeDraft,
  TransactionType,
} from "@/types/Transaction";
import { createInitialProductDraft } from "@/utils/constants/product";
import {
  INITIAL_EXPENSE_DRAFT,
  INITIAL_INCOME_DRAFT,
} from "@/utils/constants/transaction";
import { validateProductDraft } from "@/utils/validators/productValidator";
import { usePreventRemove } from "@react-navigation/native";
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import { useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const BACKDROP_COLOR = "rgba(0, 0, 0, 0.48)";

export default function AddTransactionModal() {
  const router = useRouter();
  const navigation = useNavigation();
  const { top } = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { initialType } = useLocalSearchParams<{ initialType?: string }>();

  const { showAlert } = useAlertDialog();
  const { addIncome } = useIncomePreview();
  const { addExpense } = useExpensePreview();
  const { addProduct } = useProductPreview();

  const isOpeningHistoryRef = useRef(false);
  const isClosingFlowRef = useRef(false);
  const submittedIncomeId = useRef<string | null>(null);
  const submittedExpenseId = useRef<string | null>(null);
  const submittedProductId = useRef<string | null>(null);

  const [selectedType, setSelectedType] = useState<TransactionType>(() =>
    initialType === "product"
      ? "product"
      : initialType === "income"
        ? "income"
        : "expense",
  );

  const [incomeDraft, setIncomeDraft] =
    useState<IncomeDraft>(INITIAL_INCOME_DRAFT);
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft>(
    INITIAL_EXPENSE_DRAFT,
  );
  const [productDraft, setProductDraft] = useState(createInitialProductDraft);

  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [expenseStep, setExpenseStep] = useState<ExpenseSheetStep>("details");
  const [expenseAlert, setExpenseAlert] = useState<ExpenseAlertSetup>({
    kind: null,
  });
  const [productReviewKind, setProductReviewKind] =
    useState<AlertDeliveryKind | null>(null);
  const [expenseSubmitted, setExpenseSubmitted] = useState(false);
  const [productSubmitted, setProductSubmitted] = useState(false);

  const updateProductField: ProductDraftChange = (field, value) => {
    setProductDraft((current) => ({ ...current, [field]: value }));
  };
  const productFlow = useProductFlow(updateProductField);

  const updateIncomeField = (field: keyof IncomeDraft, value: string) => {
    setIncomeDraft((current) => ({ ...current, [field]: value }));
  };

  const updateExpenseField = (field: keyof ExpenseDraft, value: string) => {
    setExpenseDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "paymentMethod" && value === "Cash"
        ? { transactionId: "" }
        : {}),
    }));
  };

  const openIncomes = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/income");
  };

  const openExpenses = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/expense");
  };

  const openProducts = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/product");
  };

  const returnToForm = () => {
    if (selectedType === "product" && submittedProductId.current) {
      openProducts();
      return;
    }
    if (selectedType === "expense" && submittedExpenseId.current) {
      openExpenses();
      return;
    }
    if (selectedType === "income" && submittedIncomeId.current) {
      openIncomes();
      return;
    }
    setIsReviewOpen(false);
  };

  const isExpenseAlertStep =
    selectedType === "expense" && expenseStep !== "details";

  // Keep the existing Back behaviour through reviews and alert steps.
  usePreventRemove(
    isReviewOpen ||
      isExpenseAlertStep ||
      (selectedType === "product" && productFlow.step !== "details"),
    ({ data }) => {
      if (isOpeningHistoryRef.current || isClosingFlowRef.current) {
        navigation.dispatch(data.action);
        return;
      }

      if (isReviewOpen) {
        returnToForm();
      } else if (selectedType === "product") {
        Keyboard.dismiss();
        productFlow.goBack();
      } else {
        Keyboard.dismiss();
        setExpenseStep(
          expenseStep === "alert-config" ? "alert-selection" : "details",
        );
      }
    },
  );

  const closeModal = () => {
    isClosingFlowRef.current = true;
    Keyboard.dismiss();
    router.back();
  };

  const openIncomeReview = () => {
    Keyboard.dismiss();
    setIsReviewOpen(true);
  };

  const openExpenseReview = (alert: ExpenseAlertSetup) => {
    Keyboard.dismiss();
    setExpenseAlert(alert);
    setIsReviewOpen(true);
  };

  const openProductReview = (kind: AlertDeliveryKind | null) => {
    Keyboard.dismiss();
    setProductReviewKind(kind);
    setIsReviewOpen(true);
  };

  const openExpenseForm = () => {
    Keyboard.dismiss();
    setSelectedType("expense");
    setExpenseStep("details");
    setIsReviewOpen(false);
  };

  const handleIncomeSubmit = () => {
    if (submittedIncomeId.current) {
      openIncomes();
      return;
    }

    try {
      submittedIncomeId.current = addIncome(incomeDraft);
    } catch (error) {
      setIsReviewOpen(false);
      showAlert({
        type: "error",
        title: "Unable to save Income",
        message:
          error instanceof Error
            ? error.message
            : "Please try again. Your entered values have been kept.",
      });
      return;
    }

    showAlert({
      type: "success",
      presentation: "animated-success",
      title: "Income Added Successfully",
      message: "Preview only — saved for this session.",
      confirmText: "View Incomes",
      onConfirm: openIncomes,
    });
  };

  const handleExpenseSubmit = () => {
    if (submittedExpenseId.current) {
      openExpenses();
      return;
    }

    submittedExpenseId.current = addExpense(expenseDraft, expenseAlert);
    setExpenseSubmitted(true);

    showAlert({
      type: "success",
      presentation: "animated-success",
      title: "Expense Added Successfully",
      message:
        "Preview only — saved for this session. No alert has been scheduled.",
      confirmText: "View Expenses",
      onConfirm: openExpenses,
    });
  };

  const handleProductSubmit = () => {
    if (submittedProductId.current) {
      openProducts();
      return;
    }

    const errors = validateProductDraft(productDraft);
    if (Object.keys(errors).length) {
      productFlow.setStep("details");
      setIsReviewOpen(false);
      showAlert({
        type: "info",
        title: "Review Product details",
        message:
          "Some Product details are no longer valid. Check the form and tap Next to see the field errors.",
      });
      return;
    }

    if (
      productReviewKind === "custom" &&
      !productFlow.customAlerts.validate()
    ) {
      productFlow.setStep("alert-config");
      setIsReviewOpen(false);
      return;
    }

    try {
      submittedProductId.current = addProduct({
        draft: productDraft,
        documents: productFlow.documents,
        alert: {
          kind: productReviewKind,
          ...(productReviewKind === "custom"
            ? { custom: productFlow.customAlerts.draft }
            : {}),
        },
      });
    } catch (error) {
      showAlert({
        type: "error",
        title: "Unable to save Product",
        message:
          error instanceof Error
            ? error.message
            : "Please try again. Your entered values have been kept.",
      });
      return;
    }

    setProductSubmitted(true);
    showAlert({
      type: "success",
      presentation: "animated-success",
      title: "Product Added Successfully",
      message:
        "Preview only — saved for this session. Images have not been uploaded and alerts are not scheduled.",
      confirmText: "View Products",
      onConfirm: openProducts,
    });
  };

  const goHome = () => {
    isClosingFlowRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/(tabs)/home");
  };

  return (
    <View
      className="flex-1"
      style={{
        backgroundColor: isReviewOpen ? "white" : BACKDROP_COLOR,
      }}
    >
      <Stack.Screen
        options={{
          animation:
            isReviewOpen || reduceMotion ? "none" : "slide_from_bottom",
          animationDuration: 180,
        }}
      />

      {!isReviewOpen && (
        <Pressable
          className="absolute inset-0"
          accessibilityRole="button"
          accessibilityLabel="Close add transaction"
          onPress={closeModal}
        />
      )}

      {/* One owner for keyboard resizing; no overlap measurements or timers. */}
      <KeyboardAvoidingView
        behavior="height"
        enabled={!isReviewOpen}
        pointerEvents={isReviewOpen ? "none" : "box-none"}
        accessibilityElementsHidden={isReviewOpen}
        importantForAccessibility={
          isReviewOpen ? "no-hide-descendants" : "auto"
        }
        style={{
          flex: 1,
          minHeight: 0,
          opacity: isReviewOpen ? 0 : 1,
        }}
      >
        {/* The top boundary is fixed; only the space below it can shrink. */}
        <View
          pointerEvents="box-none"
          style={{
            flex: 1,
            minHeight: 0,
            paddingTop: top + 16,
          }}
        >
          <AddTransactionSheet
            selectedType={selectedType}
            incomeDraft={incomeDraft}
            expenseDraft={expenseDraft}
            productDraft={productDraft}
            onChangeProduct={updateProductField}
            onChangeExpense={updateExpenseField}
            onReviewExpense={openExpenseReview}
            isReviewOpen={isReviewOpen}
            expenseStep={expenseStep}
            onChangeExpenseStep={setExpenseStep}
            onSelectType={(type) => {
              Keyboard.dismiss();
              setExpenseStep("details");
              setSelectedType(type);
            }}
            onChangeIncome={updateIncomeField}
            onReviewIncome={openIncomeReview}
            onClose={closeModal}
            productFlow={productFlow}
            onReviewProduct={openProductReview}
          />
        </View>
      </KeyboardAvoidingView>

      {isReviewOpen && (
        <View className="absolute inset-0 bg-white">
          {selectedType === "product" ? (
            <ProductReview
              draft={productDraft}
              documents={productFlow.documents}
              alertKind={productReviewKind}
              submitted={productSubmitted}
              onBack={returnToForm}
              onSubmit={handleProductSubmit}
              onAddExpense={productSubmitted ? openProducts : openExpenseForm}
              onHome={goHome}
            />
          ) : selectedType === "expense" ? (
            <ExpenseReview
              draft={expenseDraft}
              submitted={expenseSubmitted}
              onBack={returnToForm}
              onSubmit={handleExpenseSubmit}
              onAddExpense={expenseSubmitted ? openExpenses : openExpenseForm}
              onHome={goHome}
            />
          ) : (
            <IncomeReview
              draft={incomeDraft}
              onBack={returnToForm}
              onSubmit={handleIncomeSubmit}
              onAddExpense={openExpenseForm}
            />
          )}
        </View>
      )}
    </View>
  );
}
