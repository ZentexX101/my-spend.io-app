import type { TransactionType } from "@/types/Transaction";
import { TRANSACTION_TYPES } from "@/utils/constants/transaction";
import { Pressable, ScrollView, Text } from "react-native";

interface TransactionTypeTabsProps {
  selectedType: TransactionType;
  onSelectType: (type: TransactionType) => void;
}

export const TransactionTypeTabs = ({
  selectedType,
  onSelectType,
}: TransactionTypeTabsProps) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 20,
      }}
    >
      {TRANSACTION_TYPES.map((transactionType) => {
        const isSelected = transactionType.value === selectedType;

        return (
          <Pressable
            key={transactionType.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            className={`h-9 justify-center border-b px-3 ${
              isSelected ? "border-primaryGreen" : "border-transparent"
            }`}
            onPress={() => onSelectType(transactionType.value)}
          >
            <Text
              className={`font-PlusJakartaSans-SemiBold text-xs ${
                isSelected ? "text-primaryGreen" : "text-primaryBlack"
              }`}
            >
              {transactionType.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};
