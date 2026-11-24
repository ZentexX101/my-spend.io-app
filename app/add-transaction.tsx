import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import { getErrorMessage } from "@/utils/errrorHandler";
import { retryReminders, type ReminderAttempt } from "@/api/apis/alarmService";
import { buildAddReminderSetup } from "@/utils/reminder";
// Owns transaction drafts, reviews and session saving.
// A single keyboard-aware container controls the sheet's available space.
import { AddTransactionSheet } from "@/components/Transactions/AddTransactionSheet";
import ExpenseReview from "@/components/Transactions/ExpenseReview";
import IncomeReview from "@/components/Transactions/IncomeReview";
import ProductReview from "@/components/Transactions/ProductReview";
import SubscriptionReview from "@/components/Transactions/SubscriptionReview";
import type { LoanDraftChange } from "@/types/Loan";
import { createInitialLoanDraft } from "@/utils/constants/loan";
import { useLoanFlow } from "@/hooks/useLoanFlow";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import { validateLoanDraft } from "@/utils/validators/loanValidator";
import LoanReview from "@/components/Transactions/LoanReview";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import { validateSubscriptionDraft } from "@/utils/validators/subscriptionValidator";
import type { SubscriptionDraftChange } from "@/types/Subscription";
import { createInitialSubscriptionDraft } from "@/utils/constants/subscription";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useProductFlow } from "@/hooks/useProductFlow";
import { useSubscriptionFlow } from "@/hooks/useSubscriptionFlow";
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
  createInitialExpenseDraft,
  createInitialIncomeDraft,
} from "@/utils/constants/transaction";
import { validateProductDraft } from "@/utils/validators/productValidator";
import { usePreventRemove } from "@react-navigation/native";
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import { Keyboard, Pressable, View } from "react-native";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  KeyboardController,
} from "react-native-keyboard-controller";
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
  const client = useQueryClient();
  const { user } = useAuth();
  const account = user?.userId;
  const activeAccount = useRef(account);
  activeAccount.current = account;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const { addIncome, pending: incomeSaving } = useIncomePreview();
  const { addExpense } = useExpensePreview();
  const expenseDocuments = useProductFlow(() => {});
  const [expenseSaving, setExpenseSaving] = useState(false);
  const expenseSavingRef = useRef(false);
  const { addProduct } = useProductPreview();
  const [productSaving, setProductSaving] = useState(false);
  const productOutcomeUnknown = useRef(false);
  const { addSubscription } = useSubscriptionPreview();
  const { addLoan } = useLoanPreview();
  const submittedLoanId = useRef<string | null>(null);
  const [loanSubmitted, setLoanSubmitted] = useState(false);
  const [loanSaving, setLoanSaving] = useState(false);
  const loanOutcomeUnknown = useRef(false);
  const [loanReviewKind, setLoanReviewKind] =
    useState<AlertDeliveryKind | null>(null);
  const submittedSubscriptionId = useRef<string | null>(null);
  const [subscriptionSubmitted, setSubscriptionSubmitted] = useState(false);
  const [subscriptionSaving, setSubscriptionSaving] = useState(false);
  const subscriptionOutcomeUnknown = useRef(false);
  const [subscriptionReviewKind, setSubscriptionReviewKind] =
    useState<AlertDeliveryKind | null>(null);

  const isOpeningHistoryRef = useRef(false);
  const isClosingFlowRef = useRef(false);
  const submittedIncomeId = useRef<string | null>(null);
  const submittedExpenseId = useRef<string | null>(null);
  const submittedProductId = useRef<string | null>(null);

  const [selectedType, setSelectedType] = useState<TransactionType>(() =>
    initialType === "loan"
      ? "loan"
      : initialType === "subscription"
        ? "subscription"
        : initialType === "product"
          ? "product"
          : initialType === "income"
            ? "income"
            : "expense",
  );
  const incomeReviewOpeningRef = useRef(false);
  const incomeReviewRequestRef = useRef(0);

  useEffect(() => {
    incomeReviewOpeningRef.current = false;

    return () => {
      incomeReviewRequestRef.current += 1;
      incomeReviewOpeningRef.current = false;
    };
  }, [selectedType]);

  const [incomeDraft, setIncomeDraft] =
    useState<IncomeDraft>(createInitialIncomeDraft);
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft>(
    createInitialExpenseDraft,
  );
  const [productDraft, setProductDraft] = useState(createInitialProductDraft);
  const [loanDraft, setLoanDraft] = useState(createInitialLoanDraft);
  const updateLoanField: LoanDraftChange = (field, value) => {
    // Keep both type-specific drafts so switching Loan Type never destroys input.
    setLoanDraft((current) => ({ ...current, [field]: value }));
  };
  const [subscriptionDraft, setSubscriptionDraft] = useState(
    createInitialSubscriptionDraft,
  );
  const updateSubscriptionField: SubscriptionDraftChange = (field, value) => {
    setSubscriptionDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "paymentMethod" && value !== "Credit Card"
        ? { cardLastDigits: "" }
        : {}),
    }));
  };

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
  const subscriptionFlow = useSubscriptionFlow();
  const loanFlow = useLoanFlow();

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

  const openSubscriptions = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/subscription");
  };

  const returnToForm = () => {
    if (expenseSavingRef.current) return;
    if (selectedType === "loan" && submittedLoanId.current) {
      openLoans();
      return;
    }
    if (selectedType === "subscription" && submittedSubscriptionId.current) {
      openSubscriptions();
      return;
    }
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
      (selectedType === "loan" && loanFlow.step !== "details") ||
      (selectedType === "subscription" &&
        subscriptionFlow.step !== "details") ||
      (selectedType === "product" && productFlow.step !== "details"),
    ({ data }) => {
      if (expenseSavingRef.current || incomeSubmitPending.current) return;
      if (isOpeningHistoryRef.current || isClosingFlowRef.current) {
        navigation.dispatch(data.action);
        return;
      }

      if (isReviewOpen) {
        returnToForm();
      } else if (selectedType === "loan") {
        Keyboard.dismiss();
        loanFlow.goBack();
      } else if (selectedType === "subscription") {
        Keyboard.dismiss();
        subscriptionFlow.goBack();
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

  const openIncomeReview = async () => {
    if (incomeReviewOpeningRef.current || isReviewOpen) return;

    incomeReviewOpeningRef.current = true;
    const request = ++incomeReviewRequestRef.current;

    try {
      await KeyboardController.dismiss();

      if (
        request !== incomeReviewRequestRef.current ||
        isClosingFlowRef.current ||
        isOpeningHistoryRef.current
      ) {
        return;
      }

      setIsReviewOpen(true);
    } catch {
      if (
        request !== incomeReviewRequestRef.current ||
        isClosingFlowRef.current ||
        isOpeningHistoryRef.current
      ) {
        return;
      }

      showAlert({
        type: "error",
        title: "Unable to open Income review",
        message: "Please tap Next again. Your entered values have been kept.",
      });
    } finally {
      if (request === incomeReviewRequestRef.current) {
        incomeReviewOpeningRef.current = false;
      }
    }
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

  const openSubscriptionReview = (kind: AlertDeliveryKind | null) => {
    Keyboard.dismiss();
    setSubscriptionReviewKind(kind);
    setIsReviewOpen(true);
  };

  const openLoanReview = (kind: AlertDeliveryKind | null) => {
    Keyboard.dismiss();
    setLoanReviewKind(kind);
    setIsReviewOpen(true);
  };

  const openLoans = () => {
    isOpeningHistoryRef.current = true;
    Keyboard.dismiss();
    router.dismissTo("/loan");
  };

  const handleLoanSubmit = async () => {
    if (expenseSavingRef.current) return;
    if (loanOutcomeUnknown.current) {
      openLoans();
      return;
    }
    // A ref guards rapid repeated taps before React commits the submitted UI state.
    if (submittedLoanId.current) {
      openLoans();
      return;
    }
    if (Object.keys(validateLoanDraft(loanDraft)).length) {
      loanFlow.setStep("details");
      setIsReviewOpen(false);
      showAlert({
        type: "info",
        title: "Review Loan details",
        message:
          "Check the form and tap Next to see the fields that need attention.",
      });
      return;
    }
    if (
      loanReviewKind !== null &&
      !(
        loanReviewKind === "email"
          ? loanFlow.emailAlerts
          : loanFlow.customAlerts
      ).validate()
    ) {
      loanFlow.setStep("alert-config");
      setIsReviewOpen(false);
      return;
    }
    try {
      expenseSavingRef.current = true;
      setLoanSaving(true);
      const result = await addLoan({
        draft: loanDraft,
        alert: buildAddReminderSetup(
          loanReviewKind,
          loanFlow.customAlerts.draft,
          loanFlow.emailAlerts.draft,
        ),
      });
      if (!mounted.current || activeAccount.current !== account) return;
      submittedLoanId.current = result.id;
      setLoanSubmitted(true);
      if (result.reminders.length)
        showExpenseResult(result.reminders, false, undefined, "loan");
      else
        showAlert({
          type: "success",
          presentation: "animated-success",
          title: "Loan Added Successfully",
          message: "Your Loan has been saved successfully.",
          confirmText: "View Loans",
          onConfirm: openLoans,
        });
    } catch (error) {
      if (!mounted.current || activeAccount.current !== account) return;
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      loanOutcomeUnknown.current = !status || status >= 500;
      showAlert({
        type: loanOutcomeUnknown.current ? "warning" : "error",
        title: loanOutcomeUnknown.current
          ? "Check Loan save status"
          : "Unable to save Loan",
        message:
          getErrorMessage(error, "Loan could not be confirmed.") +
          (loanOutcomeUnknown.current
            ? " Check Loans before submitting again; it may already have been saved."
            : " Your entries have been kept."),
        ...(loanOutcomeUnknown.current
          ? { confirmText: "View Loans", onConfirm: openLoans }
          : {}),
      });
    } finally {
      expenseSavingRef.current = false;
      if (mounted.current) setLoanSaving(false);
    }
  };

  const handleSubscriptionSubmit = async () => {
    if (expenseSavingRef.current) return;
    if (subscriptionOutcomeUnknown.current) {
      openSubscriptions();
      return;
    }
    if (submittedSubscriptionId.current) {
      openSubscriptions();
      return;
    }
    if (Object.keys(validateSubscriptionDraft(subscriptionDraft)).length) {
      subscriptionFlow.setStep("details");
      setIsReviewOpen(false);
      showAlert({
        type: "info",
        title: "Review Subscription details",
        message:
          "Check the form and tap Next to see the fields that need attention.",
      });
      return;
    }
    if (
      subscriptionReviewKind !== null &&
      !(
        subscriptionReviewKind === "email"
          ? subscriptionFlow.emailAlerts
          : subscriptionFlow.customAlerts
      ).validate()
    ) {
      subscriptionFlow.setStep("alert-config");
      setIsReviewOpen(false);
      return;
    }
    try {
      expenseSavingRef.current = true;
      setSubscriptionSaving(true);
      const result = await addSubscription({
        draft: subscriptionDraft,
        alert: buildAddReminderSetup(
          subscriptionReviewKind,
          subscriptionFlow.customAlerts.draft,
          subscriptionFlow.emailAlerts.draft,
        ),
      });
      if (!mounted.current || activeAccount.current !== account) return;
      submittedSubscriptionId.current = result.id;
      setSubscriptionSubmitted(true);
      if (result.reminders.length)
        showExpenseResult(result.reminders, false, undefined, "subscription");
      else
        showAlert({
          type: "success",
          presentation: "animated-success",
          title: "Subscription Added Successfully",
          message: "Your subscription has been saved successfully.",
          confirmText: "View Subscriptions",
          onConfirm: openSubscriptions,
        });
    } catch (error) {
      if (!mounted.current || activeAccount.current !== account) return;
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      subscriptionOutcomeUnknown.current = !status || status >= 500;
      showAlert({
        type: subscriptionOutcomeUnknown.current ? "warning" : "error",
        title: subscriptionOutcomeUnknown.current
          ? "Check Subscription save status"
          : "Unable to save Subscription",
        message:
          getErrorMessage(error, "Subscription could not be confirmed.") +
          (subscriptionOutcomeUnknown.current
            ? " Check Subscriptions before submitting again; it may already have been saved."
            : " Your entries have been kept."),
        ...(subscriptionOutcomeUnknown.current
          ? { confirmText: "View Subscriptions", onConfirm: openSubscriptions }
          : {}),
      });
    } finally {
      expenseSavingRef.current = false;
      if (mounted.current) setSubscriptionSaving(false);
    }
  };

  const openExpenseForm = () => {
    if (expenseSavingRef.current) return;
    Keyboard.dismiss();
    setSelectedType("expense");
    setExpenseStep("details");
    setIsReviewOpen(false);
  };

  const incomeSubmitPending = useRef(false);
  const handleIncomeSubmit = async () => {
    if (incomeSubmitPending.current) return;
    if (submittedIncomeId.current) {
      openIncomes();
      return;
    }

    try {
      incomeSubmitPending.current = true;
      submittedIncomeId.current = await addIncome(incomeDraft);
    } catch (error) {
      incomeSubmitPending.current = false;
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

    incomeSubmitPending.current = false;
    showAlert({
      type: "success",
      presentation: "animated-success",
      title: "Income Added Successfully",
      message: "Preview only — saved for this session.",
      confirmText: "View Incomes",
      onConfirm: openIncomes,
    });
  };

  const showExpenseResult = (
    attempts: ReminderAttempt[],
    busy = false,
    failure?: string,
    entity: "expense" | "product" | "subscription" | "loan" = "expense",
  ) => {
    if (!mounted.current || activeAccount.current !== account) return;
    const noun =
      entity === "loan"
        ? "Loan"
        : entity === "subscription"
          ? "Subscription"
          : entity === "product"
            ? "Product"
            : "Expense";
    const plural =
      entity === "loan"
        ? "Loans"
        : entity === "subscription"
          ? "Subscriptions"
          : entity === "product"
            ? "Products"
            : "Expenses";
    const open =
      entity === "loan"
        ? openLoans
        : entity === "subscription"
          ? openSubscriptions
          : entity === "product"
            ? openProducts
            : openExpenses;
    const complete = attempts.every((row) => row.status === "confirmed");
    showAlert({
      type: complete ? "success" : "warning",
      presentation: "reminder-result",
      keepOpen: !complete,
      loading: busy,
      title: complete ? noun + " saved successfully" : noun + " saved",
      message: busy
        ? "Checking and saving your reminders..."
        : complete
          ? noun + " and reminders saved successfully."
          : failure ||
            "Some reminders couldn't be created. Retry now or add them later using Manage Reminder.",
      confirmText: complete
        ? "View " + plural
        : busy
          ? "Retrying..."
          : "Retry Reminder",
      showCancel: !complete,
      cancelText: "View " + plural,
      onCancel: open,
      onConfirm: complete
        ? open
        : () => {
            if (expenseSavingRef.current) return;
            expenseSavingRef.current = true;
            showExpenseResult(attempts, true, undefined, entity);
            void retryReminders(
              attempts,
              () => mounted.current && activeAccount.current === account,
              entity === "loan" ? "Loan" : entity,
            )
              .then(() => {
                void client.invalidateQueries({
                  queryKey: [entity + "Alarms", account],
                });
                showExpenseResult(
                  attempts,
                  false,
                  attempts.find((row) => row.status !== "confirmed")?.error,
                  entity,
                );
              })
              .catch((error) =>
                showExpenseResult(
                  attempts,
                  false,
                  getErrorMessage(error, "Unable to check reminders."),
                  entity,
                ),
              )
              .finally(() => {
                expenseSavingRef.current = false;
              });
          },
    });
  };
  const handleExpenseSubmit = async () => {
    if (expenseSavingRef.current) return;
    if (submittedExpenseId.current) {
      openExpenses();
      return;
    }
    expenseSavingRef.current = true;
    setExpenseSaving(true);
    try {
      const result = await addExpense(
        { ...expenseDraft, image: expenseDocuments.documents.product },
        expenseAlert,
      );
      if (!mounted.current || activeAccount.current !== account) return;
      submittedExpenseId.current = result.id;
      setExpenseSubmitted(true);
      if (result.reminders.length) showExpenseResult(result.reminders);
      else
        showAlert({
          type: "success",
          presentation: "animated-success",
          title: "Expense Added Successfully",
          message: "Your expense has been saved successfully.",
          confirmText: "View Expenses",
          onConfirm: openExpenses,
        });
    } catch (error) {
      showAlert({
        type: "error",
        title: "Unable to save Expense",
        message: getErrorMessage(
          error,
          "Please retry. Your entries have been kept.",
        ),
      });
    } finally {
      expenseSavingRef.current = false;
      setExpenseSaving(false);
    }
  };

  const handleProductSubmit = async () => {
    if (expenseSavingRef.current) return;
    if (productOutcomeUnknown.current) {
      openProducts();
      return;
    }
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
      productReviewKind !== null &&
      !(
        productReviewKind === "email"
          ? productFlow.emailAlerts
          : productFlow.customAlerts
      ).validate()
    ) {
      productFlow.setStep("alert-config");
      setIsReviewOpen(false);
      return;
    }

    try {
      expenseSavingRef.current = true;
      setProductSaving(true);
      const result = await addProduct({
        draft: productDraft,
        documents: productFlow.documents,
        alert: buildAddReminderSetup(
          productReviewKind,
          productFlow.customAlerts.draft,
          productFlow.emailAlerts.draft,
        ),
      });
      if (!mounted.current || activeAccount.current !== account) return;
      submittedProductId.current = result.id;
      setProductSubmitted(true);
      if (result.reminders.length)
        showExpenseResult(result.reminders, false, undefined, "product");
      else
        showAlert({
          type: "success",
          presentation: "animated-success",
          title: "Product Added Successfully",
          message: "Your product has been saved successfully.",
          confirmText: "View Products",
          onConfirm: openProducts,
        });
    } catch (error) {
      if (!mounted.current || activeAccount.current !== account) return;
      // Backend may save Product before its linked Expense call fails. Check server records before another submission.
      productOutcomeUnknown.current = true;
      showAlert({
        type: "warning",
        title: "Check Product save status",
        message:
          getErrorMessage(error, "Product could not be confirmed.") +
          " Check Products before submitting again; the Product may already have been saved.",
        confirmText: "View Products",
        onConfirm: openProducts,
      });
    } finally {
      expenseSavingRef.current = false;
      if (mounted.current) setProductSaving(false);
    }
  };

  const goHome = () => {
    if (expenseSavingRef.current) return;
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
            expenseDocuments={expenseDocuments}
            loanDraft={loanDraft}
            onChangeLoan={updateLoanField}
            loanFlow={loanFlow}
            onReviewLoan={openLoanReview}
            selectedType={selectedType}
            incomeDraft={incomeDraft}
            expenseDraft={expenseDraft}
            productDraft={productDraft}
            subscriptionDraft={subscriptionDraft}
            subscriptionFlow={subscriptionFlow}
            onReviewSubscription={openSubscriptionReview}
            onChangeSubscription={updateSubscriptionField}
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
          {selectedType === "loan" ? (
            <LoanReview
              input={{
                draft: loanDraft,
                alert: buildAddReminderSetup(
                  loanReviewKind,
                  loanFlow.customAlerts.draft,
                  loanFlow.emailAlerts.draft,
                ),
              }}
              submitted={loanSubmitted}
              submitting={loanSaving}
              onBack={returnToForm}
              onSubmit={handleLoanSubmit}
              onHome={goHome}
              onAddExpense={loanSubmitted ? openLoans : openExpenseForm}
            />
          ) : selectedType === "subscription" ? (
            <SubscriptionReview
              input={{
                draft: subscriptionDraft,
                alert: buildAddReminderSetup(
                  subscriptionReviewKind,
                  subscriptionFlow.customAlerts.draft,
                  subscriptionFlow.emailAlerts.draft,
                ),
              }}
              submitted={subscriptionSubmitted}
              submitting={subscriptionSaving}
              onBack={returnToForm}
              onSubmit={handleSubscriptionSubmit}
              onHome={goHome}
              onAddExpense={
                subscriptionSubmitted ? openSubscriptions : openExpenseForm
              }
            />
          ) : selectedType === "product" ? (
            <ProductReview
              draft={productDraft}
              documents={productFlow.documents}
              alertKind={productReviewKind}
              submitted={productSubmitted}
              onBack={returnToForm}
              submitting={productSaving}
              onSubmit={handleProductSubmit}
              onAddExpense={productSubmitted ? openProducts : openExpenseForm}
              onHome={goHome}
            />
          ) : selectedType === "expense" ? (
            <ExpenseReview
              submitting={expenseSaving}
              draft={{
                ...expenseDraft,
                image: expenseDocuments.documents.product,
              }}
              submitted={expenseSubmitted}
              onBack={returnToForm}
              onSubmit={handleExpenseSubmit}
              onAddExpense={expenseSubmitted ? openExpenses : openExpenseForm}
              onHome={goHome}
            />
          ) : (
            <IncomeReview
              submitting={incomeSaving}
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
