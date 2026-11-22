// Expense stats use a separate period from log filters, matching the office layout.
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import type { ExpenseOverviewData } from "@/types/Expense";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { Text, View } from "react-native";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import LoadingDots from "@/components/ui/LoadingDots";
import LoadingPulse from "@/components/ui/LoadingPulse";

export default function ExpenseOverview({
  data,
  onReports,
  onDateRange,
  onAdd,
  onBalanceInfo,
  loading = false,
}: {
  data: ExpenseOverviewData;
  onReports: () => void;
  onDateRange: () => void;
  onAdd: () => void;
  onBalanceInfo: () => void;
  loading?: boolean;
}) {
  const money = useAccountMoney();
  const positive = data.balance >= 0;
  return (
    <View className="gap-3">
      <TransactionOverviewHeader
        entity="Expense"
        periodLabel={data.periodLabel}
        onReports={onReports}
        onDateRange={onDateRange}
        onAdd={onAdd}
      />
      <View className="gap-2 rounded-xl bg-inputField p-2">
        <View
          className={`min-h-11 flex-row items-center rounded-md pl-2 ${positive ? "bg-lightPrimaryGreen" : "bg-destructiveLight"}`}
        >
          <Text
            className={`min-w-0 flex-1 font-PlusJakartaSans-medium-500 text-xs ${positive ? "text-primaryGreen" : "text-validationError"}`}
          >
            {positive ? "Remaining Balance" : "Over Expense"}{" "}
            {!loading && money(Math.abs(data.balance))}
          </Text>
          {loading && (
            <LoadingDots label="Loading remaining balance" height={16} />
          )}
          <IncomeIconButton
            appearance="plain"
            icon="information-circle-outline"
            tone={positive ? "green" : "danger"}
            label="Explain expense balance"
            onPress={onBalanceInfo}
          />
        </View>
        <TransactionMetricCards
          loading={loading}
          metrics={[
            {
              label: "Income",
              value: money(data.income),
              background: "bg-lightPrimaryGreen",
              foreground: "text-primaryGreen",
            },
            {
              label: "Expense",
              value: money(data.expense),
              background: "bg-destructiveLight",
              foreground: "text-validationError",
            },
          ]}
        />
        <View className="gap-3 rounded-lg bg-white p-2">
          <Text className="font-PlusJakartaSans-SemiBold text-[13px] text-primaryBlack">
            Top Expense Category
          </Text>
          {loading ? (
            <LoadingPulse
              accessibilityLabel="Loading top Expense categories"
              className="h-16 rounded-lg bg-inputField"
            />
          ) : !data.topCategories.length ? (
            <TransactionEmptyState message="You do not have any Expense yet" />
          ) : (
            data.topCategories.slice(0, 2).map((item, index) => (
              <View
                key={item.category.id}
                className="flex-row items-center gap-2 rounded-lg border border-inputFieldBorder p-3"
              >
                <ExpenseCategoryIcon category={item.category} />
                <View className="min-w-0 flex-1 gap-1">
                  <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                    {item.category.name}
                  </Text>
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                    Top {index + 1}
                  </Text>
                </View>
                <View className="items-end gap-1">
                  <Text className="font-PlusJakartaSans-medium-500 text-[13px] text-primaryBlack">
                    {money(item.amount)}
                  </Text>
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGreen">
                    {item.changePercent === null
                      ? "—"
                      : `${item.changePercent}%`}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </View>
    </View>
  );
}
