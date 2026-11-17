// Composes Income reports from session data while keeping date filters independent.
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import IncomeReportChart from "@/components/Reports/IncomeReportChart";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { toDateOnly } from "@/utils/date";
import { formatIncomeAmount } from "@/utils/income";
import {
  buildIncomeCategoryReport,
  buildIncomeReportSummary,
  buildIncomeReportTrend,
  type ChartReportRange,
  type ReportRange,
} from "@/utils/reports";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";

const moneyOrEmpty = (value: number | null) =>
  value === null ? "N/A" : formatIncomeAmount(value);

export default function IncomeReportPage({
  active,
  entryReady = true,
  onReady,
}: {
  active: boolean;
  entryReady?: boolean;
  onReady?: () => void;
}) {
  const { entries } = useIncomePreview();
  const { entries: expenses } = useExpensePreview();

  const [today, setToday] = useState(() => toDateOnly(new Date()));
  const [chartRange, setChartRange] = useState<ChartReportRange>("7");
  const [categoryRange, setCategoryRange] = useState<ReportRange>("7");

  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );

  const summary = useMemo(
    () => buildIncomeReportSummary(entries, expenses, today),
    [entries, expenses, today],
  );
  const trend = useMemo(
    () => buildIncomeReportTrend(entries, chartRange, today),
    [entries, chartRange, today],
  );
  const categories = useMemo(
    () => buildIncomeCategoryReport(entries, categoryRange, today).slice(0, 3),
    [entries, categoryRange, today],
  );

  return (
    <ScrollView
      className="flex-1"
      nestedScrollEnabled
      directionalLockEnabled
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        padding: 20,
        paddingBottom: 40,
        gap: 16,
      }}
    >
      <View className="gap-2 rounded-lg bg-inputField p-2">
        <TransactionMetricCards
          badgeRadius="default"
          metrics={[
            {
              label: "Income",
              value: moneyOrEmpty(summary.income),
              background: "bg-lightPrimaryGreen",
              foreground: "text-primaryGreen",
            },
            {
              label: "Expense",
              value: moneyOrEmpty(summary.expense),
              background: "bg-destructiveLight",
              foreground: "text-validationError",
            },
          ]}
        />
        <TransactionMetricCards
          badgeRadius="default"
          metrics={[
            {
              label: "Avg. Daily Income",
              value: moneyOrEmpty(summary.daily),
              background: "bg-alertCallBackground",
              foreground: "text-alertCallText",
            },
            {
              label: "Avg. Monthly Income",
              value: moneyOrEmpty(summary.monthly),
              background: "bg-incomeAverageBackground",
              foreground: "text-incomeAverageText",
            },
          ]}
        />
      </View>

      <View className="gap-4 rounded-2xl border border-inputFieldBorder bg-white px-3 pb-5 pt-4">
        <View className="flex-row items-center gap-2">
          <Text
            accessibilityRole="header"
            className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
          >
            Income Overview
          </Text>
          <ReportRangeField
            title="Income chart period"
            value={chartRange}
            active={active}
            allowLifetime={false}
            onChange={(value) => {
              if (value !== "lifetime") setChartRange(value);
            }}
          />
        </View>

        <IncomeReportChart
          entryReady={entryReady}
          onReady={onReady}
          points={trend.points}
          hasData={trend.hasData}
          range={chartRange}
          active={active}
        />
      </View>

      <View className="gap-4 rounded-2xl border border-inputFieldBorder bg-white px-3 pb-4 pt-4">
        <View className="flex-row items-center gap-2">
          <Text
            accessibilityRole="header"
            className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
          >
            Top 3 Income Category
          </Text>
          <ReportRangeField
            title="Top income categories period"
            value={categoryRange}
            active={active}
            onChange={setCategoryRange}
          />
        </View>

        {categories.length === 0 ? (
          <View className="min-h-[220px] items-center justify-center">
            <TransactionEmptyState message="You do not have any Income yet" />
          </View>
        ) : (
          <View className="gap-3">
            {categories.map((category, index) => {
              const change = category.change;
              const negative = typeof change === "number" && change < 0;
              const changeText =
                change === null
                  ? "—"
                  : change === "New"
                    ? "New"
                    : `${Math.abs(change).toFixed(1)}%`;

              return (
                <View
                  key={category.source.id}
                  className="flex-row items-center gap-2 rounded-lg border border-inputFieldBorder p-2"
                >
                  <IncomeSourceIcon source={category.source} size={32} />

                  <View className="min-w-0 flex-1 gap-1">
                    <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                      {category.source.name}
                    </Text>
                    <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                      Top {index + 1}
                    </Text>
                  </View>

                  <View className="max-w-[45%] items-end gap-1">
                    <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
                      {formatIncomeAmount(category.amount)}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      {typeof change === "number" && change !== 0 && (
                        <IncomeIcon
                          name={negative ? "caret-down" : "caret-up"}
                          size={10}
                          className={
                            negative
                              ? "text-validationError"
                              : "text-primaryGreen"
                          }
                        />
                      )}
                      <Text
                        className={`font-PlusJakartaSans-Regular text-[10px] ${
                          change === null || change === 0
                            ? "text-primaryGray"
                            : negative
                              ? "text-validationError"
                              : "text-primaryGreen"
                        }`}
                      >
                        {changeText}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
