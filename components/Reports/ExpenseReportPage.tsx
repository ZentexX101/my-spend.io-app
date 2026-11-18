// Coordinates independent Expense report ranges from live session providers.
import ExpenseCategoryReport from "@/components/Reports/ExpenseCategoryReport";
import ExpenseComparisonChart from "@/components/Reports/ExpenseComparisonChart";
import ExpenseReportRankings from "@/components/Reports/ExpenseReportRankings";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { toDateOnly } from "@/utils/date";
import {
  buildExpenseReportGroups,
  buildExpenseComparison,
  buildExpenseReportSummary,
} from "@/utils/expenseReports";
import { formatIncomeAmount } from "@/utils/income";
import type { ChartReportRange, ReportRange } from "@/utils/reports";
import { useFocusEffect } from "expo-router";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";

const moneyOrEmpty = (value: number | null) =>
  value === null ? "N/A" : formatIncomeAmount(value);

export default function ExpenseReportPage({
  active,
  onReady,
}: {
  active: boolean;
  onReady?: () => void;
}) {
  const { entries } = useExpensePreview();
  const { entries: incomes } = useIncomePreview();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  const [categoryRange, setCategoryRange] = useState<ReportRange>("7");
  const [topRange, setTopRange] = useState<ReportRange>("7");
  const [eventRange, setEventRange] = useState<ReportRange>("7");
  const [comparisonRange, setComparisonRange] =
    useState<ChartReportRange>("30");
  // Pager navigation depends on the shell commit, never either chart's layout.
  useLayoutEffect(() => {
    onReady?.();
  }, [onReady]);
  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );
  const summary = useMemo(
    () => buildExpenseReportSummary(entries, incomes, today),
    [entries, incomes, today],
  );
  const categories = useMemo(
    () => buildExpenseReportGroups(entries, categoryRange, today, "category"),
    [entries, categoryRange, today],
  );
  const topCategories = useMemo(
    // Independent controls still produce independent results when ranges differ.
    () => topRange === categoryRange ? categories : buildExpenseReportGroups(entries, topRange, today, "category"),
    [entries, topRange, categoryRange, categories, today],
  );
  const events = useMemo(
    () => buildExpenseReportGroups(entries, eventRange, today, "event"),
    [entries, eventRange, today],
  );
  const comparison = useMemo(
    () => buildExpenseComparison(entries, comparisonRange, today),
    [entries, comparisonRange, today],
  );
  // Non-chart content is usable while each chart prepares inside its own region.
  const sections = [
    <View
      key="summary"
      className="gap-2 rounded-lg bg-inputField p-2"
    >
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
            label: "Avg. Daily Expenses",
            value: moneyOrEmpty(summary.daily),
            background: "bg-alertCallBackground",
            foreground: "text-alertCallText",
          },
          {
            label: "Avg. Monthly Expense",
            value: moneyOrEmpty(summary.monthly),
            background: "bg-incomeAverageBackground",
            foreground: "text-incomeAverageText",
          },
        ]}
      />
    </View>,
    <ExpenseCategoryReport
      key="categories"
      rows={categories}
      range={categoryRange}
      active={active}
      onRangeChange={setCategoryRange}
    />,
    <ExpenseReportRankings
      key="top-categories"
      kind="category"
      rows={topCategories}
      range={topRange}
      active={active}
      onRangeChange={setTopRange}
    />,
    <ExpenseReportRankings
      key="events"
      kind="event"
      rows={events}
      range={eventRange}
      active={active}
      onRangeChange={setEventRange}
    />,
    <ExpenseComparisonChart
      key="comparison"
      points={comparison.points}
      hasData={comparison.hasData}
      range={comparisonRange}
      active={active}
      onRangeChange={setComparisonRange}
    />,
  ];
  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        removeClippedSubviews={false}
        nestedScrollEnabled
        directionalLockEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      >
        {sections}
      </ScrollView>
    </View>
  );
}
