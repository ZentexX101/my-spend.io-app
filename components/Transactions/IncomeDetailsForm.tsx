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
import type { IncomeDraft, IncomeFormErrors } from "@/types/Transaction";
import {
  INCOME_SOURCE_OPTIONS,
  MOST_USED_INCOME_SOURCE_NAMES,
  PAYMENT_METHOD_OPTIONS,
} from "@/utils/constants/transaction";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import FieldError from "@/components/ui/FieldError";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
} from "react-native";

interface IncomeDetailsFormProps {
  draft: IncomeDraft;
  errors: IncomeFormErrors;
  validationAttempt: number;
  onChange: (field: keyof IncomeDraft, value: string) => void;
  isActive?: boolean;
}

interface SelectFieldProps {
  label: string;
  value: string;
  placeholder: string;
  leadingIcon?: ReactNode;
  isDate?: boolean;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  errorMessage?: string;
}

function SelectField({
  label,
  value,
  placeholder,
  leadingIcon,
  isDate = false,
  onPress,
  onLayout,
  errorMessage,
}: SelectFieldProps) {
  return (
    <>
      {/* No wrapper: field coordinates stay relative to the form content. */}
      <Pressable
        accessibilityRole="button"
        className={`min-h-[60px] flex-row items-center rounded border bg-inputField px-2 py-3 ${
          errorMessage
            ? "border-validationError"
            : "mb-3 border-inputFieldBorder"
        }`}
        onPress={onPress}
        onLayout={onLayout}
      >
        <View className="flex-1">
          <Text
            className={`mb-1 font-PlusJakartaSans-Regular text-[10px] ${
              errorMessage ? "text-validationError" : "text-primaryGray"
            }`}
          >
            {label}
          </Text>

          <View className="flex-row items-center gap-1">
            {leadingIcon}

            <Text
              className={`flex-1 font-PlusJakartaSans-Regular text-sm ${
                value || isDate ? "text-primaryBlack" : "text-primaryGray"
              }`}
              numberOfLines={1}
            >
              {value || placeholder}
            </Text>
          </View>
        </View>

        <MaterialCommunityIcons
          name={isDate ? "calendar-month-outline" : "chevron-down"}
          size={isDate ? 16 : 14}
          color="#545454"
        />
      </Pressable>

      <FieldError message={errorMessage} />
    </>
  );
}
type PickerType = "source" | "date" | "payment";

interface ActivePicker {
  type: PickerType;
  anchor: LayoutRectangle;
}

export default function IncomeDetailsForm({
  draft,
  errors,
  validationAttempt,
  isActive = true,
  onChange,
}: IncomeDetailsFormProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [activePicker, setActivePicker] = useState<ActivePicker | null>(null);

  const scrollViewRef = useRef<ScrollView>(null);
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

  const closePicker = useCallback(() => {
    pendingPickerRef.current = null;
    setActivePicker(null);
  }, []);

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

      requestAnimationFrame(() => showPicker(pendingPicker));
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [revealNotes, showPicker]);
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
          className={`min-h-[60px] rounded border bg-inputField px-2 py-3 ${
            errors.amount
              ? "border-validationError"
              : "mb-3 border-inputFieldBorder"
          }`}
        >
          <Text
            className={`mb-1 font-PlusJakartaSans-Regular text-[10px] ${
              errors.amount ? "text-validationError" : "text-primaryGray"
            }`}
          >
            Amount *
          </Text>

          <TextInput
            accessibilityLabel="Income amount"
            className="p-0 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
            keyboardType="decimal-pad"
            placeholder="$0"
            placeholderTextColor="#545454"
            value={draft.amount}
            onChangeText={(value) => onChange("amount", value)}
          />
        </View>

        <FieldError message={errors.amount} />

        <SelectField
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

        <SelectField
          label="Source *"
          value={draft.source}
          placeholder="Select source"
          onLayout={(event) => {
            sourceLayoutRef.current = event.nativeEvent.layout;
          }}
          onPress={() => openPicker("source")}
          leadingIcon={
            selectedSource ? (
              <IncomeSourceIcon source={selectedSource} size={16} />
            ) : undefined
          }
          errorMessage={errors.source}
        />

        <SelectField
          label="Payment Method"
          value={draft.paymentMethod}
          placeholder="Select payment method"
          onLayout={(event) => {
            paymentLayoutRef.current = event.nativeEvent.layout;
          }}
          onPress={() => openPicker("payment")}
          leadingIcon={
            selectedPaymentMethod ? (
              <PaymentMethodIcon method={selectedPaymentMethod} />
            ) : undefined
          }
        />

        <Pressable
          accessibilityRole="button"
          className="items-end py-1"
          onPress={() => setShowNotes((currentValue) => !currentValue)}
        >
          <Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack underline">
            {showNotes ? "Hide Input Field" : "Additional Input Field"}
          </Text>
        </Pressable>

        {showNotes && (
          <View className="mt-2 min-h-[80px] rounded border border-inputFieldBorder bg-inputField px-2 py-3">
            <Text className="mb-1 font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
              Notes
            </Text>

            <TextInput
              className="min-h-[40px] p-0 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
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
