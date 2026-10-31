// components/Transactions/IncomeDetailsForm.tsx
// Collects income transaction details and optionally reveals the Notes field.
import CashIcon from "@/assets/icons/transactions/payment-method-cash.svg";
import SalaryIcon from "@/assets/icons/transactions/income-source-salary.svg";
import type { IncomeDraft } from "@/types/Transaction";
import { MaterialCommunityIcons } from "@expo/vector-icons";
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
} from "react-native";

interface IncomeDetailsFormProps {
  draft: IncomeDraft;
  onChange: (field: keyof IncomeDraft, value: string) => void;
  onSelectField: (fieldLabel: string) => void;
}

interface SelectFieldProps {
  label: string;
  value: string;
  placeholder: string;
  leadingIcon?: ReactNode;
  isDate?: boolean;
  onPress: () => void;
}

function SelectField({
  label,
  value,
  placeholder,
  leadingIcon,
  isDate = false,
  onPress,
}: SelectFieldProps) {
  const displayValue = value || placeholder;

  return (
    <Pressable
      accessibilityRole="button"
      className="mb-3 min-h-[60px] flex-row items-center rounded border border-inputFieldBorder bg-inputField px-2 py-3"
      onPress={onPress}
    >
      <View className="flex-1">
        <Text className="mb-1 font-PlusJakartaSans-regular-400 text-[10px] text-primaryGray">
          {label}
        </Text>

        <View className="flex-row items-center gap-1">
          {leadingIcon}

          <Text
            className={`flex-1 font-PlusJakartaSans-regular-400 text-sm ${
              value || isDate ? "text-primaryBlack" : "text-primaryGray"
            }`}
            numberOfLines={1}
          >
            {displayValue}
          </Text>
        </View>
      </View>

      <MaterialCommunityIcons
        name={isDate ? "calendar-month-outline" : "chevron-down"}
        size={isDate ? 16 : 14}
        color="#545454"
      />
    </Pressable>
  );
}

export default function IncomeDetailsForm({
  draft,
  onChange,
  onSelectField,
}: IncomeDetailsFormProps) {
  const [showNotes, setShowNotes] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const notesFocusedRef = useRef(false);

  // Run again after keyboard or viewport changes, rather than guessing a delay.
  const revealNotes = useCallback(() => {
    if (!notesFocusedRef.current) return;

    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: false });
    });
  }, []);

  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", revealNotes);

    return () => subscription.remove();
  }, [revealNotes]);

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-5 pb-6"
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      ref={scrollViewRef}
      onLayout={revealNotes}
      onContentSizeChange={revealNotes}
    >
      <Text className="mb-3 font-PlusJakartaSans-semiBold-600 text-base text-primaryBlack">
        Income Details
      </Text>

      <View className="mb-3 min-h-[60px] rounded border border-inputFieldBorder bg-inputField px-2 py-3">
        <Text className="mb-1 font-PlusJakartaSans-regular-400 text-[10px] text-primaryGray">
          Amount *
        </Text>

        <TextInput
          className="p-0 font-PlusJakartaSans-regular-400 text-sm text-primaryBlack"
          keyboardType="decimal-pad"
          placeholder="$0"
          placeholderTextColor="#545454"
          value={draft.amount}
          onChangeText={(value) => onChange("amount", value)}
        />
      </View>

      <SelectField
        label="Date *"
        value={draft.date}
        placeholder="dd-mm-yyyy"
        isDate
        onPress={() => onSelectField("Date picker")}
      />

      <SelectField
        label="Source *"
        value={draft.source}
        placeholder="Select source"
        onPress={() => onSelectField("Income source selector")}
        leadingIcon={
          <View
            className="h-4 w-4 items-center justify-center rounded-full bg-[#FFF0B2]"
            style={{
              shadowColor: "#FF9800",
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.28,
              shadowRadius: 2,
              elevation: 1,
            }}
          >
            <SalaryIcon />
          </View>
        }
      />

      <SelectField
        label="Payment Method"
        value={draft.paymentMethod}
        placeholder="Select payment method"
        onPress={() => onSelectField("Payment method selector")}
        leadingIcon={<CashIcon />}
      />

      <Pressable
        accessibilityRole="button"
        className="items-end py-1"
        onPress={() => setShowNotes((currentValue) => !currentValue)}
      >
        <Text className="font-PlusJakartaSans-regular-400 text-xs text-primaryBlack underline">
          {showNotes ? "Hide Input Field" : "Additional Input Field"}
        </Text>
      </Pressable>

      {showNotes && (
        <View className="mt-2 min-h-[80px] rounded border border-inputFieldBorder bg-inputField px-2 py-3">
          <Text className="mb-1 font-PlusJakartaSans-regular-400 text-[10px] text-primaryGray">
            Notes
          </Text>

          <TextInput
            className="min-h-[40px] p-0 font-PlusJakartaSans-regular-400 text-sm text-primaryBlack"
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
  );
}
