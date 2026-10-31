// Collects scrollable expense details before confirmation and API submission.
import type { ExpenseDraft } from "@/types/Transaction";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

interface ExpenseDetailsFormProps {
  draft: ExpenseDraft;
  onChange: (field: keyof ExpenseDraft, value: string) => void;
  onSelectField: (fieldLabel: string) => void;
}

interface SelectFieldProps {
  label: string;
  value: string;
  placeholder: string;
  icon:
    | "calendar-month-outline"
    | "tag-outline"
    | "calendar-star"
    | "wallet-outline";
  onPress: () => void;
}

const SelectField = ({
  label,
  value,
  placeholder,
  icon,
  onPress,
}: SelectFieldProps) => {
  return (
    <Pressable
      className="mb-3 min-h-[70px] flex-row items-center justify-between rounded-2xl bg-inputField px-4 py-3"
      onPress={onPress}
    >
      <View className="flex-1">
        <Text className="mb-1 font-PlusJakartaSans-Regular text-xs text-primaryGray">
          {label}
        </Text>

        <View className="flex-row items-center gap-2">
          <MaterialCommunityIcons name={icon} size={18} color="#00A46B" />

          <Text
            className={`font-PlusJakartaSans-medium-500 text-base ${
              value ? "text-primaryBlack" : "text-primaryGray"
            }`}
          >
            {value || placeholder}
          </Text>
        </View>
      </View>

      <MaterialCommunityIcons name="chevron-down" size={22} color="#545454" />
    </Pressable>
  );
};

export const ExpenseDetailsForm = ({
  draft,
  onChange,
  onSelectField,
}: ExpenseDetailsFormProps) => {
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text className="mb-4 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
        Expense Details
      </Text>

      <View className="mb-3 min-h-[70px] rounded-2xl bg-inputField px-4 py-3">
        <Text className="mb-1 font-PlusJakartaSans-Regular text-xs text-primaryGray">
          Name
        </Text>

        <TextInput
          className="font-PlusJakartaSans-medium-500 text-base text-primaryBlack"
          placeholder="Coffee"
          placeholderTextColor="#545454"
          returnKeyType="next"
          value={draft.name}
          onChangeText={(value) => onChange("name", value)}
        />
      </View>

      <View className="mb-3 min-h-[70px] rounded-2xl bg-inputField px-4 py-3">
        <Text className="mb-1 font-PlusJakartaSans-Regular text-xs text-primaryGray">
          Amount *
        </Text>

        <TextInput
          className="font-PlusJakartaSans-medium-500 text-base text-primaryBlack"
          placeholder="0"
          placeholderTextColor="#545454"
          keyboardType="decimal-pad"
          value={draft.amount}
          onChangeText={(value) => onChange("amount", value)}
        />
      </View>

      <SelectField
        label="Date *"
        value={draft.date}
        placeholder="Select date"
        icon="calendar-month-outline"
        onPress={() => onSelectField("Date picker")}
      />

      <SelectField
        label="Category *"
        value={draft.category}
        placeholder="Select category"
        icon="tag-outline"
        onPress={() => onSelectField("Category selector")}
      />

      <SelectField
        label="Event"
        value={draft.event}
        placeholder="Select event"
        icon="calendar-star"
        onPress={() => onSelectField("Event selector")}
      />

      <SelectField
        label="Payment Method"
        value={draft.paymentMethod}
        placeholder="Select method"
        icon="wallet-outline"
        onPress={() => onSelectField("Payment method selector")}
      />

      <View className="min-h-[70px] rounded-2xl bg-inputField px-4 py-3">
        <Text className="mb-1 font-PlusJakartaSans-Regular text-xs text-primaryGray">
          Notes
        </Text>

        <TextInput
          className="font-PlusJakartaSans-medium-500 text-base text-primaryBlack"
          placeholder="Optional"
          placeholderTextColor="#545454"
          value={draft.notes}
          onChangeText={(value) => onChange("notes", value)}
        />
      </View>
    </ScrollView>
  );
};
