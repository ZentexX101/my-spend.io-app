// Coordinates the transaction sheet, shared Income draft, and full-page review.
import { AddTransactionSheet } from "@/components/Transactions/AddTransactionSheet";
import IncomeReview from "@/components/Transactions/IncomeReview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { IncomeDraft, TransactionType } from "@/types/Transaction";
import { INITIAL_INCOME_DRAFT } from "@/utils/constants/transaction";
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
  const navigation = useNavigation();
  const isOpeningIncomesRef = useRef(false);
  const { initialType } = useLocalSearchParams<{
    initialType?: string;
  }>();
  const { showAlert } = useAlertDialog();
  const containerRef = useRef<View>(null);
  const keyboardTopRef = useRef<number | null>(null);

  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const [availableHeight, setAvailableHeight] = useState(0);
  const [selectedType, setSelectedType] = useState<TransactionType>(() =>
    initialType === "income" ? "income" : "expense",
  );
  const [incomeDraft, setIncomeDraft] =
    useState<IncomeDraft>(INITIAL_INCOME_DRAFT);
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  const returnToIncome = useCallback(() => {
    setSelectedType("income");
    setIsReviewOpen(false);
  }, []);

  // Normal Back restores the form; View Incomes may leave the completed flow.
  usePreventRemove(isReviewOpen, ({ data }) => {
    if (isOpeningIncomesRef.current) {
      navigation.dispatch(data.action);
      return;
    }

    returnToIncome();
  });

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
    setIsReviewOpen(false);
  };

  const handleIncomeSubmit = () => {
    // Preview only: real success will follow the create-income API response.
    showAlert({
      type: "success",
      presentation: "animated-success",
      title: "Income Added Successfully",
      message: "Preview only — nothing saved.",
      confirmText: "View Incomes",
      onConfirm: () => {
        isOpeningIncomesRef.current = true;
        router.dismissTo("/income");
      },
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
          isReviewOpen={isReviewOpen}
          onSelectType={setSelectedType}
          onChangeIncome={updateIncomeField}
          onReviewIncome={openIncomeReview}
          onClose={closeModal}
        />
      </View>

      {isReviewOpen && (
        <View className="absolute inset-0 bg-white">
          <IncomeReview
            draft={incomeDraft}
            onBack={returnToIncome}
            onSubmit={handleIncomeSubmit}
            onAddExpense={openExpenseForm}
          />
        </View>
      )}
    </View>
  );
}
