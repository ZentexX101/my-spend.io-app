// Owns Income/Expense drafts, review navigation and local Expense submission.
import type { ProductDraftChange } from "@/types/Product";
import ProductReview from "@/components/Transactions/ProductReview";
import type { AlertDeliveryKind } from "@/types/Alert";
import { createInitialProductDraft } from "@/utils/constants/product";
import { useProductFlow } from "@/hooks/useProductFlow";
import { AddTransactionSheet } from "@/components/Transactions/AddTransactionSheet";
import ExpenseReview from "@/components/Transactions/ExpenseReview";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import IncomeReview from "@/components/Transactions/IncomeReview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useProductPreview } from "@/hooks/useProductPreview";
import { validateProductDraft } from "@/utils/validators/productValidator";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import type {
  ExpenseDraft,
  IncomeDraft,
  TransactionType,
} from "@/types/Transaction";
import type { ExpenseSheetStep, ExpenseAlertSetup } from "@/types/Expense";
import {
  INITIAL_INCOME_DRAFT,
  INITIAL_EXPENSE_DRAFT,
} from "@/utils/constants/transaction";
import { usePreventRemove } from "@react-navigation/native";
import {
  useLocalSearchParams,
  useNavigation,
  useRouter,
  Stack,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  View,
  type KeyboardEvent,
} from "react-native";

const BACKDROP_COLOR = "rgba(0, 0, 0, 0.48)";
const KEYBOARD_CLEARANCE = 12;

export default function AddTransactionModal() {
  const router = useRouter();
  const [productDraft, setProductDraft] = useState(createInitialProductDraft);

  const updateProductField: ProductDraftChange = (field, value) => {
    setProductDraft((current) => ({ ...current, [field]: value }));
  };
  const productFlow = useProductFlow(updateProductField);
  const navigation = useNavigation();
  const isOpeningHistoryRef = useRef(false);
  const isClosingFlowRef = useRef(false);
  const { initialType } = useLocalSearchParams<{
    initialType?: string;
  }>();
  const { showAlert } = useAlertDialog();
  const { addExpense } = useExpensePreview();
  const { addIncome } = useIncomePreview();
  const submittedIncomeId = useRef<string | null>(null);
  const { addProduct } = useProductPreview();
  const submittedProductId = useRef<string | null>(null);
  const [productSubmitted, setProductSubmitted] = useState(false);

  const openProducts = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/product");
  };
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft>(
    INITIAL_EXPENSE_DRAFT,
  );
  const [expenseAlert, setExpenseAlert] = useState<ExpenseAlertSetup>({
    kind: null,
  });
  const submittedExpenseId = useRef<string | null>(null);
  const [expenseSubmitted, setExpenseSubmitted] = useState(false);
  const openExpenses = () => {
    isOpeningHistoryRef.current = true;
    router.dismissTo("/expense");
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
  const containerRef = useRef<View>(null);
  const keyboardTopRef = useRef<number | null>(null);

  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const [availableHeight, setAvailableHeight] = useState(0);
  const [selectedType, setSelectedType] = useState<TransactionType>(() =>
    initialType === "product"
      ? "product"
      : initialType === "income"
        ? "income"
        : "expense",
  );
  const [incomeDraft, setIncomeDraft] =
    useState<IncomeDraft>(INITIAL_INCOME_DRAFT);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [productReviewKind, setProductReviewKind] =
    useState<AlertDeliveryKind | null>(null);

  const openProductReview = (kind: AlertDeliveryKind | null) => {
    Keyboard.dismiss();
    keyboardTopRef.current = null;
    setKeyboardOverlap(0);
    setProductReviewKind(kind);
    setIsReviewOpen(true);
  };
  const [expenseStep, setExpenseStep] = useState<ExpenseSheetStep>("details");
  const isExpenseAlertStep =
    selectedType === "expense" && expenseStep !== "details";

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

  // Back walks through local steps; an explicit close may leave the whole flow.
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

  const updateIncomeField = (field: keyof IncomeDraft, value: string) => {
    setIncomeDraft((currentDraft) => ({
      ...currentDraft,
      [field]: value,
    }));
  };

  const updateKeyboardOverlap = useCallback(() => {
    if (isReviewOpen) {
      setKeyboardOverlap(0);
      return;
    }

    containerRef.current?.measureInWindow((_x, y, _width, height) => {
      const keyboardTop = keyboardTopRef.current;

      if (keyboardTop === null) {
        setKeyboardOverlap(0);
        return;
      }

      // Avoid double-counting space Android already removed through resize.
      const containerBottom = y + height;
      setKeyboardOverlap(
        Math.max(0, containerBottom - keyboardTop) + KEYBOARD_CLEARANCE,
      );
    });
  }, [isReviewOpen]);

  useEffect(() => {
    const handleKeyboardFrame = (event: KeyboardEvent) => {
      keyboardTopRef.current = event.endCoordinates.screenY;
      updateKeyboardOverlap();
    };

    const showSubscription = Keyboard.addListener(
      "keyboardDidShow",
      handleKeyboardFrame,
    );

    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTopRef.current = null;
      setKeyboardOverlap(0);
    });

    const frameSubscription =
      Platform.OS === "ios"
        ? Keyboard.addListener("keyboardWillChangeFrame", handleKeyboardFrame)
        : undefined;

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      frameSubscription?.remove();
    };
  }, [updateKeyboardOverlap]);

  const closeModal = () => {
    isClosingFlowRef.current = true;
    Keyboard.dismiss();
    router.back();
  };

  const openIncomeReview = () => {
    Keyboard.dismiss();
    keyboardTopRef.current = null;
    setKeyboardOverlap(0);
    setIsReviewOpen(true);
  };

  const openExpenseForm = () => {
    setSelectedType("expense");
    setExpenseStep("details");
    setIsReviewOpen(false);
  };

  const openExpenseReview = (alert: ExpenseAlertSetup) => {
    Keyboard.dismiss();
    keyboardTopRef.current = null;
    setKeyboardOverlap(0);
    setExpenseAlert(alert);
    setIsReviewOpen(true);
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
  const openIncomes = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/income");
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

  return (
    <View
      ref={containerRef}
      collapsable={false}
      className="flex-1"
      onLayout={updateKeyboardOverlap}
      style={{
        backgroundColor: isReviewOpen ? "white" : BACKDROP_COLOR,
        paddingBottom: isReviewOpen ? 0 : keyboardOverlap,
      }}
    >
      <Stack.Screen
        options={{
          animation: isReviewOpen ? "none" : "slide_from_bottom",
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

      {/* Keep form state mounted, but inaccessible while Review is visible. */}
      <View
        className="flex-1 justify-end"
        pointerEvents={isReviewOpen ? "none" : "auto"}
        accessibilityElementsHidden={isReviewOpen}
        importantForAccessibility={
          isReviewOpen ? "no-hide-descendants" : "auto"
        }
        style={{ opacity: isReviewOpen ? 0 : 1 }}
        onLayout={(event) => {
          setAvailableHeight(event.nativeEvent.layout.height);
        }}
      >
        <AddTransactionSheet
          availableHeight={availableHeight}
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

      {isReviewOpen && (
        <View className="absolute inset-0 bg-white">
          {selectedType === "product" ? (
            <ProductReview
              draft={productDraft}
              documents={productFlow.documents}
              alertKind={productReviewKind}
              onBack={returnToForm}
              submitted={productSubmitted}
              onSubmit={handleProductSubmit}
              onAddExpense={productSubmitted ? openProducts : openExpenseForm}
              onHome={() => {
                isClosingFlowRef.current = true;
                router.dismissTo("/(tabs)/home");
              }}
            />
          ) : selectedType === "expense" ? (
            <ExpenseReview
              draft={expenseDraft}
              submitted={expenseSubmitted}
              onBack={returnToForm}
              onSubmit={handleExpenseSubmit}
              onAddExpense={expenseSubmitted ? openExpenses : openExpenseForm}
              onHome={() => {
                isClosingFlowRef.current = true;
                router.dismissTo("/(tabs)/home");
              }}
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
