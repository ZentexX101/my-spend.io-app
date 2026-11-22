// Shared log layout and measured actions; feature adapters supply data and badges.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import { parseDateOnly } from "@/utils/date";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { useRef, type ReactNode } from "react";
import { Text, View, type LayoutRectangle } from "react-native";

export default function TransactionLogRow({
  title,
  date,
  amount,
  icon,
  expense = false,
  entity = expense ? "Expense" : "Income",
  titleAccessory,
  dateLabel,
  onActions,
}: {
  title: string;
  date: string;
  amount: number;
  icon: ReactNode;
  expense?: boolean;
  entity?: "Income" | "Expense" | "Product" | "Subscription";
  titleAccessory?: ReactNode;
  dateLabel?: string;
  onActions: (anchor: LayoutRectangle) => void;
}) {
  const formatIncomeAmount = useAccountMoney();
  const actionRef = useRef<View>(null);
  const isProduct = entity === "Product" || entity === "Subscription";

  const titleElement = (
    <Text
      className={`font-PlusJakartaSans-medium-500 text-primaryBlack ${
        isProduct ? "shrink text-xs" : "shrink text-sm"
      }`}
    >
      {title}
    </Text>
  );

  return (
    <View
      className={`mb-2 flex-row items-center gap-2 border border-inputFieldBorder bg-white p-3 ${
        isProduct ? "rounded-lg" : "rounded"
      }`}
    >
      {icon}

      <View className="min-w-0 flex-1 gap-1">
        {titleAccessory ? (
          <View className="flex-row flex-wrap items-center gap-1.5">
            {titleElement}
            {titleAccessory}
          </View>
        ) : (
          titleElement
        )}

        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          {dateLabel ??
            parseDateOnly(date)?.toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
              year: "numeric",
            })}
        </Text>
      </View>

      <Text
        className={`shrink font-PlusJakartaSans-medium-500 text-sm ${
          isProduct
            ? "text-primaryBlack"
            : entity === "Expense"
              ? "text-validationError"
              : "text-primaryGreen"
        }`}
      >
        {formatIncomeAmount(amount)}
      </Text>

      <View ref={actionRef} collapsable={false}>
        <IncomeIconButton
          appearance="plain"
          iconSize={16}
          icon="ellipsis-vertical"
          label={`Actions for ${title} ${entity.toLowerCase()}`}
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
