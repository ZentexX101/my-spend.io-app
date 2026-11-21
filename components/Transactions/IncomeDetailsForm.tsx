import { useFormCurrency } from "@/hooks/useFormCurrency";
import { useCatalogOptions, useCatalogDraftLock } from "@/providers/CatalogProvider";
// Collects income details, manages anchored pickers,
// and keeps the optional Notes input visible during keyboard changes.
import PaymentMethodPicker, {
  PaymentMethodIcon,
} from "@/components/Transactions/PaymentMethodPicker";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import { formatDateOnly } from "@/utils/date";
import IncomeSourcePicker, {
  IncomeSourceIcon,
} from "@/components/Transactions/IncomeSourcePicker";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import type { IncomeDraft, IncomeFormErrors } from "@/types/Transaction";
import {
  INCOME_SOURCE_OPTIONS as DEFAULT_INCOME_SOURCE_OPTIONS,
  MOST_USED_INCOME_SOURCE_NAMES,
  PAYMENT_METHOD_OPTIONS as DEFAULT_PAYMENT_METHOD_OPTIONS,
} from "@/utils/constants/transaction";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import FieldEditIcon from "@/assets/icons/income/income-edit-field.svg";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutRectangle,
} from "react-native";

// All Edit controls share one trailing column, independent of icon dimensions.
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

interface IncomeDetailsFormProps {
  variant?: "add" | "edit";
  draft: IncomeDraft;
  errors: IncomeFormErrors;
  validationAttempt: number;
  onChange: (field: keyof IncomeDraft, value: string) => void;
  isActive?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
}

type PickerType = "source" | "date" | "payment";

interface ActivePicker {
  type: PickerType;
  anchor: LayoutRectangle;
}

export default function IncomeDetailsForm({
  variant = "add",
  draft,
  errors,
  validationAttempt,
  isActive = true,
  onChange,
  onPickerOpenChange,
}: IncomeDetailsFormProps) {
  const INCOME_SOURCE_OPTIONS = useCatalogOptions("Income", DEFAULT_INCOME_SOURCE_OPTIONS);
  useCatalogDraftLock("Income", draft.source);
  const PAYMENT_METHOD_OPTIONS = useCatalogOptions("Transaction", DEFAULT_PAYMENT_METHOD_OPTIONS);
  useCatalogDraftLock("Transaction", draft.paymentMethod);

  const currencyHint = useFormCurrency();
  const isEditing = variant === "edit";
  const [showNotes, setShowNotes] = useState(isEditing);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [activePicker, setActivePicker] = useState<ActivePicker | null>(null);

  // Prevent horizontal form swipes while a picker is open.
  useEffect(() => {
    onPickerOpenChange?.(activePicker !== null);

    return () => onPickerOpenChange?.(false);
  }, [activePicker, onPickerOpenChange]);

  const scrollViewRef = useRef<ScrollView>(null);
  const amountInputRef = useRef<TextInput>(null);
  const notesInputRef = useRef<TextInput>(null);
  const notesFocusedRef = useRef(false);
  const sourceLayoutRef = useRef<LayoutRectangle | null>(null);
  const dateLayoutRef = useRef<LayoutRectangle | null>(null);
  const paymentLayoutRef = useRef<LayoutRectangle | null>(null);
  const scrollOffsetRef = useRef(0);
  const pendingPickerRef = useRef<PickerType | null>(null);
  const amountLayoutRef = useRef<LayoutRectangle | null>(null);
  const handledValidationAttemptRef = useRef(0);

  const selectedSource = INCOME_SOURCE_OPTIONS.find(
    (source) => source.name === draft.source,
  );
  const selectedPaymentMethod = PAYMENT_METHOD_OPTIONS.find(
    (method) => method.name === draft.paymentMethod,
  );

  // Convert each field's content position into the visible form coordinates.
  const showPicker = useCallback((type: PickerType) => {
    const layouts = {
      source: sourceLayoutRef.current,
      date: dateLayoutRef.current,
      payment: paymentLayoutRef.current,
    };
    const layout = layouts[type];

    if (!layout) return;

    setActivePicker({
      type,
      anchor: {
        ...layout,
        y: layout.y - scrollOffsetRef.current,
      },
    });
  }, []);

  const { schedule: schedulePickerOpen, cancel: cancelPickerOpen } =
    useLayoutSettledCallback(showPicker, viewportHeight);

  const closePicker = useCallback(() => {
    pendingPickerRef.current = null;
    cancelPickerOpen();
    setActivePicker(null);
  }, [cancelPickerOpen]);

  useEffect(() => {
    if (!isActive) {
      notesFocusedRef.current = false;
      closePicker();
    }
  }, [isActive, closePicker]);

  useEffect(() => {
    // Run once per failed Next tap, not whenever an error clears.
    if (validationAttempt === handledValidationAttemptRef.current) return;
    handledValidationAttemptRef.current = validationAttempt;

    notesFocusedRef.current = false;
    closePicker();
    Keyboard.dismiss();

    // Wait for inline error messages to participate in layout.
    const frame = requestAnimationFrame(() => {
      const firstInvalidLayout = errors.amount
        ? amountLayoutRef.current
        : errors.date
          ? dateLayoutRef.current
          : errors.source
            ? sourceLayoutRef.current
            : null;

      if (firstInvalidLayout) {
        scrollViewRef.current?.scrollTo({
          y: Math.max(0, firstInvalidLayout.y - 8),
          animated: false,
        });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [validationAttempt, errors, closePicker]);

  const openPicker = (type: PickerType) => {
    notesFocusedRef.current = false;

    if (Keyboard.isVisible()) {
      pendingPickerRef.current = type;
      Keyboard.dismiss();
      return;
    }

    showPicker(type);
  };

  // Preserve the existing Notes keyboard handling.
  const revealNotes = useCallback(() => {
    if (!notesFocusedRef.current) return;

    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: false });
    });
  }, []);

  useEffect(() => {
    const showSubscription = Keyboard.addListener(
      "keyboardDidShow",
      revealNotes,
    );

    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      const pendingPicker = pendingPickerRef.current;
      if (!pendingPicker) return;

      pendingPickerRef.current = null;

      schedulePickerOpen(pendingPicker);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [revealNotes, schedulePickerOpen]);
  return (
    <View
      className="flex-1"
      onLayout={(event) => {
        setViewportHeight(event.nativeEvent.layout.height);
      }}
    >
      <ScrollView
        ref={scrollViewRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        scrollEnabled={activePicker === null}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
        }}
        onLayout={revealNotes}
        onContentSizeChange={revealNotes}
      >
        <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          Income Details
        </Text>

        <View
          onLayout={(event) => {
            amountLayoutRef.current = event.nativeEvent.layout;
          }}
          className={`min-h-[60px] rounded border bg-inputField px-2 py-3 ${isEditing ? "pr-12" : ""} ${
            errors.amount
              ? "border-validationError"
              : "mb-3 border-inputFieldBorder"
          }`}
        >
          <Text
            className={`mb-1 ${isEditing ? "font-PlusJakartaSans-medium-500 text-[13px]" : "font-PlusJakartaSans-medium-500 text-[10px]"} ${
              errors.amount ? "text-validationError" : "text-primaryGray"
            }`}
          >
            {isEditing ? "Enter amount *" : "Amount *"}
          </Text>

          <View className="flex-row items-center">
            {isEditing && (
              <Text className="font-PlusJakartaSans-medium-500 text-[15px] text-primaryBlack">
                {currencyHint.prefix}
              </Text>
            )}
            <TextInput
              ref={amountInputRef}
              accessibilityLabel="Income amount"
              className={`min-w-0 flex-1 p-0 text-primaryBlack ${isEditing ? "font-PlusJakartaSans-medium-500 text-[15px]" : "font-PlusJakartaSans-medium-500 text-sm"}`}
              keyboardType="decimal-pad"
              placeholder={isEditing ? "0" : currencyHint.placeholder}
              placeholderTextColor="#545454"
              value={draft.amount}
              onChangeText={(value) => onChange("amount", value)}
            />
          </View>
          {isEditing && (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Edit income amount"
              onPress={() => amountInputRef.current?.focus()}
              wrapperStyle={styles.editControl}
              className="h-11 w-11 items-center justify-center web:cursor-pointer"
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

        <FieldError message={errors.amount} />

        <TransactionSelectField
          isEditing={isEditing}
          label="Date *"
          value={formatDateOnly(draft.date)}
          placeholder="dd-mm-yyyy"
          isDate
          onLayout={(event) => {
            dateLayoutRef.current = event.nativeEvent.layout;
          }}
          onPress={() => openPicker("date")}
          errorMessage={errors.date}
        />

        <TransactionSelectField
          isEditing={isEditing}
          label="Source *"
          value={draft.source}
          placeholder="Select source"
          onLayout={(event) => {
            sourceLayoutRef.current = event.nativeEvent.layout;
          }}
          onPress={() => openPicker("source")}
          leadingIcon={
            !isEditing && selectedSource ? (
              <IncomeSourceIcon source={selectedSource} size={16} />
            ) : undefined
          }
          errorMessage={errors.source}
        />

        <TransactionSelectField
          isEditing={isEditing}
          label="Payment Method"
          value={draft.paymentMethod}
          placeholder="Select payment method"
          onLayout={(event) => {
            paymentLayoutRef.current = event.nativeEvent.layout;
          }}
          onPress={() => openPicker("payment")}
          leadingIcon={
            !isEditing && selectedPaymentMethod ? (
              <PaymentMethodIcon method={selectedPaymentMethod} />
            ) : undefined
          }
        />

        {!isEditing && (
          <ScalePressable
            accessibilityRole="button"
            className="items-end py-1"
            onPress={() => setShowNotes((currentValue) => !currentValue)}
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack underline">
              {showNotes ? "Hide Input Field" : "Additional Input Field"}
            </Text>
          </ScalePressable>
        )}

        {showNotes && (
          <View
            className={`min-h-[80px] rounded border border-inputFieldBorder bg-inputField px-2 py-3 ${isEditing ? "pr-12" : "mt-2"}`}
          >
            <Text
              className={`mb-1 text-primaryGray ${isEditing ? "font-PlusJakartaSans-medium-500 text-[13px]" : "font-PlusJakartaSans-medium-500 text-[10px]"}`}
            >
              Notes
            </Text>

            <TextInput
              ref={notesInputRef}
              className={`min-h-[40px] p-0 text-primaryBlack ${isEditing ? "font-PlusJakartaSans-medium-500 text-[15px]" : "font-PlusJakartaSans-medium-500 text-sm"}`}
              multiline
              placeholder="Optional"
              placeholderTextColor="#545454"
              textAlignVertical="top"
              value={draft.notes}
              onChangeText={(value) => onChange("notes", value)}
              onFocus={() => {
                notesFocusedRef.current = true;
                revealNotes();
              }}
              onBlur={() => {
                notesFocusedRef.current = false;
              }}
            />
            {isEditing && (
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Edit income notes"
                onPress={() => notesInputRef.current?.focus()}
                wrapperStyle={styles.editControl}
                className="h-11 w-11 items-center justify-center web:cursor-pointer"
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
        )}
      </ScrollView>

      {activePicker?.type === "source" && viewportHeight > 0 && (
        <IncomeSourcePicker
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          sources={INCOME_SOURCE_OPTIONS}
          mostUsedNames={MOST_USED_INCOME_SOURCE_NAMES}
          selectedName={draft.source}
          onSelect={(source) => onChange("source", source.name)}
          onClose={closePicker}
        />
      )}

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
    </View>
  );
}
