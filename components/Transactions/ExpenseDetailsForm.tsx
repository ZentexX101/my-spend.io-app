import { useFormCurrency } from "@/hooks/useFormCurrency";
import ProductDocumentsForm from "@/components/Transactions/ProductDocumentsForm";
import type { useProductFlow } from "@/hooks/useProductFlow";
import {
  useCatalogOptions,
  useCatalogDraftLock,
} from "@/providers/CatalogProvider";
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
  EXPENSE_CATEGORY_OPTIONS as DEFAULT_EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_EVENT_OPTIONS as DEFAULT_EXPENSE_EVENT_OPTIONS,
  MOST_USED_EXPENSE_CATEGORY_NAMES,
  RECENT_EXPENSE_EVENT_NAMES,
} from "@/utils/constants/expense";
import { PAYMENT_METHOD_OPTIONS as DEFAULT_PAYMENT_METHOD_OPTIONS } from "@/utils/constants/transaction";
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
import {
  KeyboardController,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import Animated, {
  measure as measureOnUI,
  scrollTo,
  useAnimatedRef,
  useFrameCallback,
  useReducedMotion,
  useScrollOffset,
  useSharedValue,
} from "react-native-reanimated";

interface ExpenseDetailsFormProps {
  children?: ReactNode;
  variant?: "add" | "edit";
  attachmentFlow?: ReturnType<typeof useProductFlow>;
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
  attachmentFlow,
  errors,
  validationAttempt,
  isActive = true,
  onChange,
  onPickerOpenChange,
}: ExpenseDetailsFormProps) => {
  const EXPENSE_CATEGORY_OPTIONS = useCatalogOptions(
    "Expense",
    DEFAULT_EXPENSE_CATEGORY_OPTIONS,
  );
  useCatalogDraftLock("Expense", draft.category);
  const EXPENSE_EVENT_OPTIONS = useCatalogOptions(
    "Event",
    DEFAULT_EXPENSE_EVENT_OPTIONS,
  );
  useCatalogDraftLock("Event", draft.event);
  const PAYMENT_METHOD_OPTIONS = useCatalogOptions(
    "Transaction",
    DEFAULT_PAYMENT_METHOD_OPTIONS,
  );
  useCatalogDraftLock("Transaction", draft.paymentMethod);

  const currencyHint = useFormCurrency();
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

  const scrollRef = useAnimatedRef<ScrollView>();
  const nativeScrollOffset = useScrollOffset(scrollRef);
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
  const reduceMotion = useReducedMotion();
  const notesFocused = useSharedValue(false);
  const notesLayout = useSharedValue({ y: 0, height: 0 });
  const contentHeight = useSharedValue(0);
  const previousKeyboardHeight = useSharedValue(0);
  const keyboardClosing = useSharedValue(false);
  const notesAutoScroll = useSharedValue(0);
  const notesBlurred = useSharedValue(false);
  const closeOrigin = useSharedValue({ keyboard: 0, offset: 0, restore: 0 });
  const lastNotesGeometry = useSharedValue({
    viewport: -1,
    y: -1,
    height: -1,
    content: -1,
  });

  // The parent owns keyboard resizing. Follow its real viewport on the UI thread,
  // instead of queueing JS scroll jumps after every keyboard/layout callback.
  const notesFrames = useFrameCallback(() => {
    if (!notesFocused.value && !notesBlurred.value) return;
    const keyboard = Math.abs(keyboardHeight.value);
    const previousKeyboard = previousKeyboardHeight.value;
    const moving = Math.abs(keyboard - previousKeyboard) > 0.5;
    if (keyboard < previousKeyboard - 0.5 && !keyboardClosing.value) {
      keyboardClosing.value = true;
      closeOrigin.value = {
        keyboard: previousKeyboard,
        offset: nativeScrollOffset.value,
        restore: Math.min(
          notesAutoScroll.value,
          Math.max(0, nativeScrollOffset.value),
        ),
      };
    } else if (keyboard > previousKeyboard + 0.5) {
      keyboardClosing.value = false;
    }
    previousKeyboardHeight.value = keyboard;
    const viewport = measureOnUI(scrollRef);
    const field = notesLayout.value;
    if (!viewport || viewport.height <= 0 || contentHeight.value <= 0) return;
    if (keyboardClosing.value) {
      // Return only our automatic reveal distance, in sync with the keyboard.
      // User scrolling is excluded; don't wait for an end-of-close native clamp.
      const origin = closeOrigin.value;
      if (origin.restore > 0 && origin.keyboard > 0) {
        const remaining = Math.min(1, Math.max(0, keyboard / origin.keyboard));
        const target = Math.max(
          0,
          Math.min(
            origin.offset - origin.restore * (1 - remaining),
            Math.max(0, contentHeight.value - viewport.height),
          ),
        );
        if (Math.abs(target - nativeScrollOffset.value) > 0.5) {
          scrollTo(scrollRef, 0, target, false);
        }
      }
      if (keyboard <= 0) {
        notesAutoScroll.value = 0;
        notesBlurred.value = false;
      }
      return;
    }
    if (!notesFocused.value || keyboard <= 0 || field.height <= 0) return;
    const last = lastNotesGeometry.value;
    if (
      Math.abs(last.viewport - viewport.height) < 0.5 &&
      last.y === field.y &&
      last.height === field.height &&
      last.content === contentHeight.value
    )
      return;
    lastNotesGeometry.value = {
      viewport: viewport.height,
      y: field.y,
      height: field.height,
      content: contentHeight.value,
    };
    const current = nativeScrollOffset.value;
    let target = current;
    if (field.y + field.height > current + viewport.height - 12) {
      target = field.y + field.height - viewport.height + 12;
    } else if (field.y < current && field.height < viewport.height - 20) {
      target = field.y - 8;
    }
    target = Math.max(
      0,
      Math.min(target, Math.max(0, contentHeight.value - viewport.height)),
    );
    if (Math.abs(target - current) > 0.5) {
      // Keyboard motion already supplies animation; don't start competing scroll animations.
      notesAutoScroll.value = Math.max(
        0,
        notesAutoScroll.value + target - current,
      );
      scrollTo(scrollRef, 0, target, !moving && !reduceMotion);
    }
  }, false);
  const stopNotesTracking = useCallback(() => {
    notesFocused.value = false;
    notesBlurred.value = false;
    notesAutoScroll.value = 0;
    notesFrames.setActive(false);
  }, [notesFocused, notesBlurred, notesAutoScroll, notesFrames]);
  // useFrameCallback unregisters its worklet automatically when this form unmounts.
  const amountRef = useRef<TextInput>(null);
  const fieldLayouts = useRef<Partial<Record<Field, LayoutRectangle>>>({});
  const focusedField = useRef<Field | null>(null);
  const scrollOffset = useRef(0);
  const pendingPicker = useRef<PickerRequest | null>(null);
  const pickerFrame = useRef<number | null>(null);
  const handledAttempt = useRef(0);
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

  // Other fields retain their current handling; Notes has a single UI-thread owner.
  const revealFocusedField = useCallback(() => {
    requestAnimationFrame(() => {
      const field = focusedField.current;
      if (field === "notes") return;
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
  }, [viewportHeight, scrollRef]);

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
    cancelPickerOpen();
    setPreparingPicker(false);
    setActivePicker(null);
  }, [cancelPickerOpen]);

  const showPicker = useCallback((type: PickerType) => {
    const field = type === "payment" ? "paymentMethod" : type;
    const layout = fieldLayouts.current[field];

    pendingPicker.current = null;
    setPreparingPicker(false);

    if (!layout) return;

    // Read the latest scroll position after the viewport has expanded.
    setActivePicker({
      type,
      anchor: {
        ...layout,
        y: layout.y - scrollOffset.current,
      },
    });
  }, []);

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

      pickerFrame.current = requestAnimationFrame(() => {
        pickerFrame.current = null;

        if (pendingPicker.current !== request) return;
        showPicker(request.type);
      });
    });
  }, [cancelPickerFrame, showPicker]);

  const openPicker = async (type: PickerType) => {
    if (!isActive) return;

    focusedField.current = null;
    stopNotesTracking();
    cancelPickerOpen();
    setActivePicker(null);

    const keyboardVisible =
      KeyboardController.isVisible() || Keyboard.isVisible();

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
      stopNotesTracking();
      closePicker();
    }
  }, [isActive, closePicker, stopNotesTracking]);

  // Cleanup invalidates async dismissal work without updating unmounted state.
  useEffect(() => cancelPickerOpen, [cancelPickerOpen]);

  useEffect(() => {
    if (handledAttempt.current === validationAttempt) return;

    handledAttempt.current = validationAttempt;
    focusedField.current = null;
    stopNotesTracking();
    closePicker();
    Keyboard.dismiss();

    const frame = requestAnimationFrame(() => {
      const first = (["name", "amount", "category", "date"] as const).find(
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
  }, [validationAttempt, errors, closePicker, stopNotesTracking, scrollRef]);

  const measure = (field: Field) => (event: LayoutChangeEvent) => {
    fieldLayouts.current[field] = event.nativeEvent.layout;
    if (field === "notes") {
      const { y, height } = event.nativeEvent.layout;
      notesLayout.value = { y, height };
    }

    if (focusedField.current === field) revealFocusedField();
    schedulePickerOpen();
  };

  const focus = (field: Field) => () => {
    closePicker();
    focusedField.current = field;
    stopNotesTracking();
    if (field === "notes") {
      const layout = fieldLayouts.current.notes;
      if (layout) notesLayout.value = { y: layout.y, height: layout.height };
      lastNotesGeometry.value = {
        viewport: -1,
        y: -1,
        height: -1,
        content: -1,
      };
      previousKeyboardHeight.value = Math.abs(keyboardHeight.value);
      keyboardClosing.value = false;
      notesFocused.value = true;
      notesFrames.setActive(true);
    } else {
      revealFocusedField();
    }
  };

  const blur = () => {
    if (focusedField.current === "notes" && Keyboard.isVisible()) {
      // Some dismissal paths blur before the keyboard begins to move.
      notesFocused.value = false;
      notesBlurred.value = true;
    } else {
      stopNotesTracking();
    }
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
      <Animated.ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        scrollEnabled={activePicker === null && !preparingPicker}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          // Preserve deliberate user scrolling instead of restoring the old offset.
          notesAutoScroll.value = 0;
          closeOrigin.value = { ...closeOrigin.value, restore: 0 };
        }}
        onScroll={(event) => {
          scrollOffset.current = event.nativeEvent.contentOffset.y;
          schedulePickerOpen();
        }}
        onLayout={() => {
          revealFocusedField();
          schedulePickerOpen();
        }}
        onContentSizeChange={(_, height) => {
          contentHeight.value = height;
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
          placeholder={currencyHint.placeholder}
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
          label="Date"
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
            placeholder="Write notes"
            value={draft.notes}
            onFieldLayout={measure("notes")}
            onChangeText={(value) => onChange("notes", value)}
            onFocus={focus("notes")}
            onBlur={blur}
            multiline
            textAlignVertical="top"
          />
        )}

        {!isEditing && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={showNotes ? "Hide" : "Show more"}
            accessibilityState={{ expanded: showNotes }}
            className="min-h-11 items-end justify-center web:cursor-pointer"
            onPress={() => {
              if (showNotes && focusedField.current === "notes") {
                focusedField.current = null;
                stopNotesTracking();
                Keyboard.dismiss();
              }

              setShowNotes((current) => !current);
            }}
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack underline">
              {showNotes ? "Hide" : "Show more"}
            </Text>
          </ScalePressable>
        )}

        {showNotes && attachmentFlow && (
          <ProductDocumentsForm flow={attachmentFlow} expense />
        )}
        {children}
      </Animated.ScrollView>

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
