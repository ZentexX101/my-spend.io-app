// Reuses the same overview toolbar for Income and Expense.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import { Text, View } from "react-native";
export default function TransactionOverviewHeader({
  entity,
  periodLabel,
  onReports,
  onDateRange,
  onAdd,
}: {
  entity: "Income" | "Expense";
  periodLabel: string;
  onReports: () => void;
  onDateRange: () => void;
  onAdd: () => void;
}) {
  return (
    <View>
      <View className="flex-row items-center justify-between">
        <View className="min-w-0 flex-1 flex-row items-center">
          <Text className="shrink font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
            {entity} Overview
          </Text>
          <IncomeIconButton
            icon="open-outline"
            label={`Open ${entity} reports`}
            tone="green"
            onPress={onReports}
          />
        </View>
        <IncomeIconButton
          icon="calendar-outline"
          label="Change overview date range"
          onPress={onDateRange}
        />
        <IncomeIconButton
          icon="add"
          label={`Add ${entity.toLowerCase()}`}
          tone="solid"
          onPress={onAdd}
        />
      </View>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        {periodLabel}
      </Text>
    </View>
  );
}
