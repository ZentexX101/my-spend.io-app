// Shared row geometry/action measurement; callers supply financial data and artwork.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import { parseDateOnly } from "@/utils/date";
import { formatIncomeAmount } from "@/utils/income";
import { useRef, type ReactNode } from "react";
import { Text, View, type LayoutRectangle } from "react-native";
export default function TransactionLogRow({
  title,
  date,
  amount,
  icon,
  expense = false,
  onActions,
}: {
  title: string;
  date: string;
  amount: number;
  icon: ReactNode;
  expense?: boolean;
  onActions: (anchor: LayoutRectangle) => void;
}) {
  const actionRef = useRef<View>(null);
  return (
    <View className="mb-2 flex-row items-center gap-2 rounded border border-inputFieldBorder bg-white p-3">
      {icon}
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
          {title}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          {parseDateOnly(date)?.toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
          })}
        </Text>
      </View>
      <Text
        className={`shrink font-PlusJakartaSans-medium-500 text-sm ${expense ? "text-validationError" : "text-primaryGreen"}`}
      >
        {formatIncomeAmount(amount)}
      </Text>
      <View ref={actionRef} collapsable={false}>
        <IncomeIconButton
          appearance="plain"
          iconSize={16}
          icon="ellipsis-vertical"
          label={`Actions for ${title} ${expense ? "expense" : "income"}`}
          onPress={() =>
            actionRef.current?.measureInWindow((x, y, width, height) =>
              onActions({ x, y, width, height }),
            )
          }
        />
      </View>
    </View>
  );
}
