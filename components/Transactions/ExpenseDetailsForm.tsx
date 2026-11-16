// Collects an Expense draft and opens selectors after keyboard/layout completion.
// Add/Edit share fields; financial validation and saving remain owned by callers.
import FieldEditIcon from "@/assets/icons/income/income-edit-field.svg";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import PaymentMethodPicker, {
  PaymentMethodIcon,
} from "@/components/Transactions/PaymentMethodPicker";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { ExpenseDraft, ExpenseFormErrors } from "@/types/Transaction";
import {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_EVENT_OPTIONS,
  MOST_USED_EXPENSE_CATEGORY_NAMES,
  RECENT_EXPENSE_EVENT_NAMES,
} from "@/utils/constants/expense";
import { PAYMENT_METHOD_OPTIONS } from "@/utils/constants/transaction";
import { formatDateOnly } from "@/utils/date";
import { groupTransactionOptions } from "@/utils/transactionOptions";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  BackHandler,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type TextInputProps,
} from "react-native";
import { KeyboardController } from "react-native-keyboard-controller";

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
        className={`${
          inputProps.multiline ? "min-h-[80px]" : "min-h-[60px]"
        } relative rounded border bg-inputField px-2 py-3 ${
          isEditing ? "pr-12" : ""
        } ${
          errorMessage
            ? "border-validationError"
            : "mb-3 border-inputFieldBorder"
        }`}
      >
        <Text
          className={`mb-1 font-PlusJakartaSans-medium-500 ${
            isEditing ? "text-[13px]" : "text-[10px]"
          } ${errorMessage ? "text-validationError" : "text-primaryGray"}`}
        >
          {label}
        </Text>

        <TextInput
          {...inputProps}
          ref={resolvedRef}
          accessibilityLabel={label}
          accessibilityHint={errorMessage}
          className={`min-w-0 p-0 font-PlusJakartaSans-medium-500 ${
            isEditing ? "text-[15px]" : "text-sm"
          } text-primaryBlack placeholder:text-primaryGray ${
            inputProps.multiline ? "min-h-[40px]" : ""
          }`}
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
              <FieldEditIcon
                accessible={false}
                color={pressed ? "#00A46B" : "#545454"}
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

type PickerRequest = {
  type: PickerType;
  keyboardClosed: boolean;
};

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
  const { showError } = useAlertDialog();

  const [showNotes, setShowNotes] = useState(
    isEditing || Boolean(draft.notes.trim()),
  );
  const [viewportHeight, setViewportHeight] = useState(0);
  const [preparingPicker, setPreparingPicker] = useState(false);
  const [activePicker, setActivePicker] = useState<{
    type: PickerType;
    anchor: LayoutRectangle;
  } | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const amountRef = useRef<TextInput>(null);
  const fieldLayouts = useRef<Partial<Record<Field, LayoutRectangle>>>({});
  const focusedField = useRef<Field | null>(null);
  const scrollOffset = useRef(0);
  const pendingPicker = useRef<PickerRequest | null>(null);
  const pickerFrame = useRef<number | null>(null);
  const handledAttempt = useRef(0);
  // Temporary diagnostics: durations only, never draft values or credentials.
  const pickerRun = useRef(0);
  const pickerTiming = useRef<{
    id: number;
    type: PickerType;
    started: number;
    last: number;
    stages: Set<string>;
  } | null>(null);
  const reportPickerTiming = useCallback((stage: string) => {
    if (!__DEV__) return;
    const timing = pickerTiming.current;
    if (!timing || timing.stages.has(stage)) return;
    timing.stages.add(stage);
    const now = performance.now();
    console.log(
      `[Expense picker ${timing.type} #${timing.id}] ${stage}: ${Math.round(now - timing.started)} ms after onPress (+${Math.round(now - timing.last)} ms since previous log)`,
    );
    timing.last = now;
  }, []);

  const selectedMethod = PAYMENT_METHOD_OPTIONS.find(
    (method) => method.name === draft.paymentMethod,
  );
  const isCash = draft.paymentMethod === "Cash";
  const selectedCategory = EXPENSE_CATEGORY_OPTIONS.find(
    (category) => category.name === draft.category,
  );

  // Lock horizontal form swipes during keyboard dismissal and picker preparation.
  useEffect(() => {
    onPickerOpenChange?.(preparingPicker || activePicker !== null);
    return () => onPickerOpenChange?.(false);
  }, [preparingPicker, activePicker, onPickerOpenChange]);

  // Existing focused-field handling stays unchanged for the Notes checkpoint.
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

  const cancelPickerFrame = useCallback(() => {
    if (pickerFrame.current !== null) {
      cancelAnimationFrame(pickerFrame.current);
      pickerFrame.current = null;
    }
  }, []);

  const cancelPickerOpen = useCallback(() => {
    pendingPicker.current = null;
    cancelPickerFrame();
  }, [cancelPickerFrame]);

  const closePicker = useCallback(() => {
    reportPickerTiming("closed / cancelled");
    pickerTiming.current = null;
    cancelPickerOpen();
    setPreparingPicker(false);
    setActivePicker(null);
  }, [cancelPickerOpen, reportPickerTiming]);

  const showPicker = useCallback(
    (type: PickerType) => {
      const field = type === "payment" ? "paymentMethod" : type;
      const layout = fieldLayouts.current[field];

      pendingPicker.current = null;
      setPreparingPicker(false);

      if (!layout) return;

      reportPickerTiming("request picker mount");

      // Read the latest scroll position after the viewport has expanded.
      setActivePicker({
        type,
        anchor: {
          ...layout,
          y: layout.y - scrollOffset.current,
        },
      });
    },
    [reportPickerTiming],
  );

  const schedulePickerOpen = useCallback(() => {
    const request = pendingPicker.current;
    if (!request?.keyboardClosed) return;

    cancelPickerFrame();

    // Layout/scroll events restart these frames, rather than a fixed timeout.
    pickerFrame.current = requestAnimationFrame(() => {
      if (pendingPicker.current !== request) {
        pickerFrame.current = null;
        return;
      }
      reportPickerTiming("keyboard/layout settling frame 1");

      pickerFrame.current = requestAnimationFrame(() => {
        pickerFrame.current = null;

        if (pendingPicker.current !== request) return;
        reportPickerTiming("keyboard/layout settling frame 2");
        showPicker(request.type);
      });
    });
  }, [cancelPickerFrame, showPicker, reportPickerTiming]);

  const openPicker = async (type: PickerType) => {
    if (!isActive) return;

    focusedField.current = null;
    cancelPickerOpen();
    setActivePicker(null);

    const keyboardVisible =
      KeyboardController.isVisible() || Keyboard.isVisible();

    if (__DEV__ && type !== "payment") {
      const now = performance.now();
      pickerTiming.current = {
        id: ++pickerRun.current,
        type,
        started: now,
        last: now,
        stages: new Set(),
      };
      reportPickerTiming(
        `onPress (keyboard ${keyboardVisible ? "open" : "closed"})`,
      );
    } else {
      pickerTiming.current = null;
    }

    if (!keyboardVisible) {
      showPicker(type);
      return;
    }

    const request: PickerRequest = {
      type,
      keyboardClosed: false,
    };

    pendingPicker.current = request;
    setPreparingPicker(true);

    try {
      await KeyboardController.dismiss();

      // A newer tap, Back, form switch or unmount invalidates this request.
      if (pendingPicker.current !== request) return;

      request.keyboardClosed = true;
      reportPickerTiming("keyboard dismissal completed");
      schedulePickerOpen();
    } catch {
      if (pendingPicker.current !== request) return;

      closePicker();
      showError(
        "Please close the keyboard and tap the field again.",
        "Could not open selector",
      );
    }
  };

  useEffect(() => {
    const subscription = Keyboard.addListener(
      "keyboardDidShow",
      revealFocusedField,
    );
    return () => subscription.remove();
  }, [revealFocusedField]);

  useEffect(() => {
    revealFocusedField();
  }, [revealFocusedField]);

  useEffect(() => {
    if (!preparingPicker) return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        closePicker();
        return true;
      },
    );

    return () => subscription.remove();
  }, [preparingPicker, closePicker]);

  useEffect(() => {
    if (!isActive) {
      focusedField.current = null;
      closePicker();
    }
  }, [isActive, closePicker]);

  // Cleanup invalidates async dismissal work without updating unmounted state.
  useEffect(() => cancelPickerOpen, [cancelPickerOpen]);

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

      if (layout) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [validationAttempt, errors, closePicker]);

  const measure = (field: Field) => (event: LayoutChangeEvent) => {
    fieldLayouts.current[field] = event.nativeEvent.layout;

    if (focusedField.current === field) revealFocusedField();
    schedulePickerOpen();
  };

  const focus = (field: Field) => () => {
    closePicker();
    focusedField.current = field;
    revealFocusedField();
  };

  const blur = () => {
    focusedField.current = null;
  };

  return (
    <View
      className="flex-1"
      onLayout={(event) => {
        setViewportHeight(event.nativeEvent.layout.height);
        schedulePickerOpen();
      }}
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        scrollEnabled={activePicker === null && !preparingPicker}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollOffset.current = event.nativeEvent.contentOffset.y;
          schedulePickerOpen();
        }}
        onLayout={() => {
          revealFocusedField();
          schedulePickerOpen();
        }}
        onContentSizeChange={() => {
          revealFocusedField();
          schedulePickerOpen();
        }}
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
          onPress={() => {
            void openPicker("date");
          }}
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
          onPress={() => {
            void openPicker("category");
          }}
        />

        <TransactionSelectField
          isEditing={isEditing}
          label="Event"
          value={draft.event}
          placeholder="Select event"
          onLayout={measure("event")}
          onPress={() => {
            void openPicker("event");
          }}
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
          onPress={() => {
            void openPicker("payment");
          }}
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
          onTiming={__DEV__ ? reportPickerTiming : undefined}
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
          onTiming={__DEV__ ? reportPickerTiming : undefined}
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
          onTiming={__DEV__ ? reportPickerTiming : undefined}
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
