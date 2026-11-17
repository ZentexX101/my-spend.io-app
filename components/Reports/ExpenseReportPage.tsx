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
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  getExpenseReportEntryId,
  markExpenseReportEntry,
  noteExpenseReportModuleEvaluated,
} from "@/utils/expenseReportEntryTiming";
import { ScrollView, View } from "react-native";

const moneyOrEmpty = (value: number | null) =>
  value === null ? "N/A" : formatIncomeAmount(value);
noteExpenseReportModuleEvaluated("ExpenseReportPage");

export default function ExpenseReportPage({
  active,
  onReady,
}: {
  active: boolean;
  onReady?: () => void;
}) {
  const { entries } = useExpensePreview();
  const entryId = useRef(getExpenseReportEntryId()).current;
  const { entries: incomes } = useIncomePreview();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  const [categoryRange, setCategoryRange] = useState<ReportRange>("7");
  const [topRange, setTopRange] = useState<ReportRange>("7");
  const [eventRange, setEventRange] = useState<ReportRange>("7");
  const [comparisonRange, setComparisonRange] =
    useState<ChartReportRange>("30");
  // Pager navigation depends on the shell commit, never either chart's layout.
  useLayoutEffect(() => {
    markExpenseReportEntry(entryId, "Expense shell layout-effect commit / pager ready requested");
    onReady?.();
  }, [onReady, entryId]);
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
    () => buildExpenseReportGroups(entries, topRange, today, "category"),
    [entries, topRange, today],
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
      onLayout={() => markExpenseReportEntry(entryId, "Expense summary boxes laid out")}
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
        onLayout={() => markExpenseReportEntry(entryId, "Expense scroll viewport laid out")}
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
