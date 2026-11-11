// Collects a local Expense draft; only the body scrolls above the shared footer.
// Add/Edit reuse the same inputs, selectors, validation and keyboard handling.
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_EVENT_OPTIONS,
  MOST_USED_EXPENSE_CATEGORY_NAMES,
  RECENT_EXPENSE_EVENT_NAMES,
} from "@/utils/constants/expense";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import { groupTransactionOptions } from "@/utils/transactionOptions";
import PaymentMethodPicker, {
  PaymentMethodIcon,
} from "@/components/Transactions/PaymentMethodPicker";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FieldError from "@/components/ui/FieldError";
import IncomeActionGlyph from "@/components/Income/IncomeActionGlyph";
import ScalePressable from "@/components/ui/ScalePressable";
import type { ExpenseDraft, ExpenseFormErrors } from "@/types/Transaction";
import { PAYMENT_METHOD_OPTIONS } from "@/utils/constants/transaction";
import { formatDateOnly } from "@/utils/date";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode,
} from "react";
import {
  Keyboard,
  StyleSheet,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type TextInputProps,
} from "react-native";

interface ExpenseDetailsFormProps {
  children?: ReactNode;
  variant?: "add" | "edit";
  draft: ExpenseDraft;
  errors: ExpenseFormErrors;
  validationAttempt: number;
  isActive?: boolean;
  onChange: (field: keyof ExpenseDraft, value: string) => void;
  onPickerOpenChange?: (open: boolean) => void;
}

interface ExpenseInputProps extends Omit<TextInputProps, "onLayout"> {
  label: string;
  isEditing?: boolean;
  errorMessage?: string;
  inputRef?: RefObject<TextInput | null>;
  onFieldLayout: (event: LayoutChangeEvent) => void;
}

// Match the accepted Income Add field styling, including multiline Notes height.
function ExpenseInput({
  label,
  isEditing = false,
  errorMessage,
  inputRef,
  onFieldLayout,

  ...inputProps
}: ExpenseInputProps) {
  const localRef = useRef<TextInput>(null);
  const resolvedRef = inputRef ?? localRef;
  return (
    <>
      <View
        onLayout={onFieldLayout}
        className={`${inputProps.multiline ? "min-h-[80px]" : "min-h-[60px]"} relative rounded border bg-inputField px-2 py-3 ${isEditing ? "pr-12" : ""} ${errorMessage ? "border-validationError" : "mb-3 border-inputFieldBorder"}`}
      >
        <Text
          className={`mb-1 font-PlusJakartaSans-medium-500 ${isEditing ? "text-[13px]" : "text-[10px]"} ${errorMessage ? "text-validationError" : "text-primaryGray"}`}
        >
          {label}
        </Text>
        <TextInput
          {...inputProps}
          ref={resolvedRef}
          accessibilityLabel={label}
          accessibilityHint={errorMessage}
          className={`min-w-0 p-0 font-PlusJakartaSans-medium-500 ${isEditing ? "text-[15px]" : "text-sm"} text-primaryBlack placeholder:text-primaryGray ${inputProps.multiline ? "min-h-[40px]" : ""}`}
        />
        {isEditing && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${label}`}
            wrapperStyle={styles.editControl}
            className="h-full w-full items-center justify-center web:cursor-pointer"
            onPress={() => resolvedRef.current?.focus()}
          >
            {({ pressed }) => (
              <IncomeActionGlyph
                name="field"
                className={pressed ? "text-primaryGreen" : "text-primaryGray"}
              />
            )}
          </ScalePressable>
        )}
      </View>
      <FieldError message={errorMessage} />
    </>
  );
}

const styles = StyleSheet.create({
  editControl: {
    position: "absolute",
    right: 4,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
type PickerType = "date" | "payment" | "category" | "event";
type Field = keyof ExpenseDraft;

export const ExpenseDetailsForm = ({
  children,
  variant = "add",
  draft,
  errors,
  validationAttempt,
  isActive = true,
  onChange,
  onPickerOpenChange,
}: ExpenseDetailsFormProps) => {
  const isEditing = variant === "edit";
  const [showNotes, setShowNotes] = useState(
    isEditing || Boolean(draft.notes.trim()),
  );
  const [viewportHeight, setViewportHeight] = useState(0);
  const [activePicker, setActivePicker] = useState<{
    type: PickerType;
    anchor: LayoutRectangle;
  } | null>(null);

  // Prevent horizontal form swipes while a picker is open.
  useEffect(() => {
    onPickerOpenChange?.(activePicker !== null);

    return () => onPickerOpenChange?.(false);
  }, [activePicker, onPickerOpenChange]);
  const scrollRef = useRef<ScrollView>(null);
  const amountRef = useRef<TextInput>(null);
  const fieldLayouts = useRef<Partial<Record<Field, LayoutRectangle>>>({});
  const focusedField = useRef<Field | null>(null);
  const scrollOffset = useRef(0);
  const pendingPicker = useRef<PickerType | null>(null);
  const handledAttempt = useRef(0);
  const selectedMethod = PAYMENT_METHOD_OPTIONS.find(
    (method) => method.name === draft.paymentMethod,
  );
  const isCash = draft.paymentMethod === "Cash";
  const selectedCategory = EXPENSE_CATEGORY_OPTIONS.find(
    (category) => category.name === draft.category,
  );

  // Recheck after keyboard resize and multiline growth, not only initial focus.
  const revealFocusedField = useCallback(() => {
    requestAnimationFrame(() => {
      const field = focusedField.current;
      const layout = field ? fieldLayouts.current[field] : undefined;
      if (!layout || viewportHeight <= 0) return;
      const visibleBottom = scrollOffset.current + viewportHeight - 12;
      if (layout.y < scrollOffset.current) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      } else if (layout.y + layout.height > visibleBottom) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y + layout.height - viewportHeight + 12),
          animated: false,
        });
      }
    });
  }, [viewportHeight]);

  const showPicker = useCallback((type: PickerType) => {
    const field = type === "payment" ? "paymentMethod" : type;
    const layout = fieldLayouts.current[field];
    if (!layout) return;
    setActivePicker({
      type,
      anchor: { ...layout, y: layout.y - scrollOffset.current },
    });
  }, []);
  const { schedule: schedulePickerOpen, cancel: cancelPickerOpen } =
    useLayoutSettledCallback(showPicker, viewportHeight);

  const closePicker = useCallback(() => {
    pendingPicker.current = null;
    cancelPickerOpen();
    setActivePicker(null);
  }, [cancelPickerOpen]);

  const openPicker = (type: PickerType) => {
    focusedField.current = null;
    if (Keyboard.isVisible()) {
      pendingPicker.current = type;
      Keyboard.dismiss();
    } else showPicker(type);
  };

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", revealFocusedField);
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      const type = pendingPicker.current;
      pendingPicker.current = null;
      if (type) schedulePickerOpen(type);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [revealFocusedField, schedulePickerOpen]);

  useEffect(() => {
    revealFocusedField();
  }, [revealFocusedField]);

  useEffect(() => {
    if (!isActive) {
      focusedField.current = null;
      closePicker();
    }
  }, [isActive, closePicker]);

  useEffect(() => {
    if (handledAttempt.current === validationAttempt) return;
    handledAttempt.current = validationAttempt;
    focusedField.current = null;
    closePicker();
    Keyboard.dismiss();
    const frame = requestAnimationFrame(() => {
      const first = (["name", "amount", "date", "category"] as const).find(
        (field) => errors[field],
      );
      const layout = first ? fieldLayouts.current[first] : undefined;
      if (layout)
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
    });
    return () => cancelAnimationFrame(frame);
  }, [validationAttempt, errors, closePicker]);

  const measure = (field: Field) => (event: LayoutChangeEvent) => {
    fieldLayouts.current[field] = event.nativeEvent.layout;
    if (focusedField.current === field) revealFocusedField();
  };
  const focus = (field: Field) => () => {
    focusedField.current = field;
    revealFocusedField();
  };
  const blur = () => {
    focusedField.current = null;
  };

  return (
    <View
      className="flex-1"
      onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        scrollEnabled={activePicker === null}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollOffset.current = event.nativeEvent.contentOffset.y;
        }}
        onLayout={revealFocusedField}
        onContentSizeChange={revealFocusedField}
      >
        <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          Expense Details
        </Text>
        <ExpenseInput
          isEditing={isEditing}
          label="Expense description *"
          placeholder="Name"
          value={draft.name}
          errorMessage={errors.name}
          onFieldLayout={measure("name")}
          onChangeText={(value) => onChange("name", value)}
          onFocus={focus("name")}
          onBlur={blur}
          returnKeyType="next"
          onSubmitEditing={() => amountRef.current?.focus()}
        />
        <ExpenseInput
          isEditing={isEditing}
          label="Enter amount *"
          placeholder="$0"
          inputRef={amountRef}
          value={draft.amount}
          errorMessage={errors.amount}
          keyboardType="decimal-pad"
          onFieldLayout={measure("amount")}
          onChangeText={(value) => onChange("amount", value)}
          onFocus={focus("amount")}
          onBlur={blur}
        />
        <TransactionSelectField
          isEditing={isEditing}
          label="Date *"
          value={formatDateOnly(draft.date)}
          placeholder="dd-mm-yyyy"
          isDate
          errorMessage={errors.date}
          onLayout={measure("date")}
          onPress={() => openPicker("date")}
        />
        <TransactionSelectField
          isEditing={isEditing}
          label="Category *"
          value={draft.category}
          placeholder="Select category"
          leadingIcon={
            selectedCategory ? (
              <ExpenseCategoryIcon category={selectedCategory} size={20} />
            ) : undefined
          }
          errorMessage={errors.category}
          onLayout={measure("category")}
          onPress={() => openPicker("category")}
        />
        <TransactionSelectField
          isEditing={isEditing}
          label="Event"
          value={draft.event}
          placeholder="Select event"
          onLayout={measure("event")}
          onPress={() => openPicker("event")}
        />
        <TransactionSelectField
          isEditing={isEditing}
          label="Payment Method"
          value={draft.paymentMethod}
          placeholder="Select payment method"
          leadingIcon={
            selectedMethod ? (
              <PaymentMethodIcon method={selectedMethod} />
            ) : undefined
          }
          onLayout={measure("paymentMethod")}
          onPress={() => openPicker("payment")}
        />
        {!isCash && (
          <ExpenseInput
            isEditing={isEditing}
            label="Transaction ID"
            placeholder="Optional"
            value={draft.transactionId}
            onFieldLayout={measure("transactionId")}
            onChangeText={(value) => onChange("transactionId", value)}
            onFocus={focus("transactionId")}
            onBlur={blur}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
        {showNotes && (
          <ExpenseInput
            isEditing={isEditing}
            label="Notes"
            placeholder="Optional"
            value={draft.notes}
            onFieldLayout={measure("notes")}
            onChangeText={(value) => onChange("notes", value)}
            onFocus={focus("notes")}
            onBlur={blur}
            multiline
            textAlignVertical="top"
            onContentSizeChange={revealFocusedField}
          />
        )}
        {!isEditing && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={showNotes ? "Hide Notes" : "Add Notes"}
            accessibilityState={{ expanded: showNotes }}
            className="min-h-11 items-end justify-center web:cursor-pointer"
            onPress={() => {
              if (showNotes && focusedField.current === "notes") {
                focusedField.current = null;
                Keyboard.dismiss();
              }
              setShowNotes((current) => !current);
            }}
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack underline">
              {showNotes ? "Hide Notes" : "Add Notes"}
            </Text>
          </ScalePressable>
        )}
        {children}
      </ScrollView>
      {activePicker?.type === "date" && viewportHeight > 0 && (
        <CalendarDatePicker
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          value={draft.date}
          onApply={(value) => onChange("date", value)}
          onClose={closePicker}
        />
      )}
      {activePicker?.type === "payment" && viewportHeight > 0 && (
        <PaymentMethodPicker
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          methods={PAYMENT_METHOD_OPTIONS}
          selectedName={draft.paymentMethod}
          onSelect={(method) => onChange("paymentMethod", method.name)}
          onClose={closePicker}
        />
      )}
      {activePicker?.type === "category" && viewportHeight > 0 && (
        <GroupedOptionPicker
          label="expense category selector"
          sections={groupTransactionOptions(
            EXPENSE_CATEGORY_OPTIONS,
            MOST_USED_EXPENSE_CATEGORY_NAMES,
            "Most Used Categories",
            "All Categories",
          )}
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          selectedName={draft.category}
          renderIcon={(category) => <ExpenseCategoryIcon category={category} />}
          onSelect={(category) => onChange("category", category.name)}
          onClose={closePicker}
        />
      )}
      {activePicker?.type === "event" && viewportHeight > 0 && (
        <GroupedOptionPicker
          label="expense event selector"
          sections={groupTransactionOptions(
            EXPENSE_EVENT_OPTIONS,
            RECENT_EXPENSE_EVENT_NAMES,
            "Recent Events",
            "All Events",
          )}
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          maxHeight={252}
          selectedName={draft.event}
          onSelect={(event) => onChange("event", event.name)}
          onClose={closePicker}
        />
      )}
    </View>
  );
};
