// Displays Income statistics and ranked sources without owning data fetching.
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import type { IncomeOverviewData } from "@/types/Income";
import { Text, View } from "react-native";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import LoadingPulse from "@/components/ui/LoadingPulse";

interface IncomeOverviewProps {
  data: IncomeOverviewData;
  formatAmount: (amount: number) => string;
  onReports: () => void;
  onDateRange: () => void;
  onAdd: () => void;
  loading?: boolean;
}

export default function IncomeOverview({
  data,
  formatAmount,
  onReports,
  onDateRange,
  onAdd,
  loading = false,
}: IncomeOverviewProps) {
  const metrics = [
    {
      label: "Total Income",
      value: data.totalAmount,
      background: "bg-incomeTotalBackground",
      foreground: "text-incomeTotalText",
    },
    {
      label: "Avg. Daily Income",
      value: data.averageMonthlyAmount,
      background: "bg-incomeAverageBackground",
      foreground: "text-incomeAverageText",
    },
  ];

  return (
    <View className="gap-3">
      <TransactionOverviewHeader
        entity="Income"
        periodLabel={data.periodLabel}
        onReports={onReports}
        onDateRange={onDateRange}
        onAdd={onAdd}
      />

      <View className="gap-2 rounded-xl bg-inputField p-2">
        <TransactionMetricCards
          loading={loading}
          metrics={metrics.map((metric) => ({
            label: metric.label,
            value: metric.value === null ? "N/A" : formatAmount(metric.value),
            background: metric.background,
            foreground: metric.foreground,
          }))}
        />

        <View className="gap-3 rounded-lg bg-white p-2">
          <Text className="font-PlusJakartaSans-SemiBold text-[13px] text-primaryBlack">
            Top Income Source
          </Text>

          {loading ? (
            <LoadingPulse
              accessibilityLabel="Loading top Income sources"
              className="h-16 rounded-lg bg-inputField"
            />
          ) : data.topSources.length === 0 ? (
            <TransactionEmptyState message="You do not have any Income yet" />
          ) : (
            data.topSources.slice(0, 2).map((item, index) => (
              <View
                key={item.source.id}
                className="flex-row items-center gap-2 rounded-lg border border-inputFieldBorder p-3"
              >
                <View style={{ width: 24, height: 24 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      marginLeft: -4,
                      marginTop: -4,
                      transform: [{ scale: 0.75 }],
                    }}
                  >
                    <IncomeSourceIcon source={item.source} />
                  </View>
                </View>

                <View className="min-w-0 flex-1 gap-1">
                  <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                    {item.source.name}
                  </Text>
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                    Top {index + 1}
                  </Text>
                </View>

                <View className="items-end gap-1">
                  <Text className="font-PlusJakartaSans-medium-500 text-[13px] text-primaryBlack">
                    {formatAmount(item.amount)}
                  </Text>
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGreen">
                    {item.changePercent === null
                      ? "—"
                      : `${item.changePercent >= 0 ? "▴" : "▾"} ${Math.abs(item.changePercent)}%`}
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
