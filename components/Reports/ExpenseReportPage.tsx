import useScreenRefresh from "@/hooks/useScreenRefresh";
// Dedicated server reports with independent ranges and region-only loading; chart internals stay presentational.
import RemoteReport from "./RemoteReport";
import {
  groups,
  summary as parseSummary,
  trend,
} from "@/api/apis/reportService";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import { useReportMoney } from "@/hooks/useReportMoney";
import type { ReportRange, ChartReportRange } from "@/utils/reports";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import ExpenseCategoryReport from "./ExpenseCategoryReport";
import ExpenseReportRankings from "./ExpenseReportRankings";
import ExpenseComparisonChart from "./ExpenseComparisonChart";
export default function ExpenseReportPage({ active }: { active: boolean }) {
  const formatIncomeAmount = useReportMoney();
  const refresh = useScreenRefresh([{ queryKey: ["reports"], exact: false }], active);

  const [categoryRange, setCategoryRange] = useState<ReportRange>("lifetime"),
    [topRange, setTopRange] = useState<ReportRange>("7"),
    [eventRange, setEventRange] = useState<ReportRange>("7"),
    [chartRange, setChartRange] = useState<ChartReportRange>("7");
  return (
    <ScrollView
      refreshControl={refresh.control}
      alwaysBounceVertical
      className="flex-1"
      nestedScrollEnabled
      directionalLockEnabled
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
    >
      {refresh.feedback}
      <RemoteReport
        path="/meta-for-expense/summary"
        parse={(v) =>
          parseSummary(v, [
            "totalIncome",
            "totalExpense",
            "averageDailyExpenses",
            "averageMonthlyExpenses",
          ])
        }
        active={active}
      >
        {(s) => (
          <View className="gap-2 rounded-lg bg-inputField p-2">
            <TransactionMetricCards
              metrics={[
                {
                  label: "Income",
                  value: formatIncomeAmount(s.totalIncome),
                  background: "bg-lightPrimaryGreen",
                  foreground: "text-primaryGreen",
                },
                {
                  label: "Expense",
                  value: formatIncomeAmount(s.totalExpense),
                  background: "bg-destructiveLight",
                  foreground: "text-validationError",
                },
              ]}
            />
            <TransactionMetricCards
              metrics={[
                {
                  label: "Avg. Daily Expenses",
                  value: formatIncomeAmount(s.averageDailyExpenses),
                  background: "bg-alertCallBackground",
                  foreground: "text-alertCallText",
                },
                {
                  label: "Avg. Monthly Expense",
                  value: formatIncomeAmount(s.averageMonthlyExpenses),
                  background: "bg-incomeAverageBackground",
                  foreground: "text-incomeAverageText",
                },
              ]}
            />
          </View>
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Expense by Category",
          value: categoryRange,
          onChange: setCategoryRange,
          kind: "expensePie",
        }}
        path="/meta-for-expense/category-chart"
        params={{ days: categoryRange }}
        parse={(v) => groups(v, true)}
        active={active}
        height={540}
      >
        {(rows) => (
          <ExpenseCategoryReport
            rows={rows}
            range={categoryRange}
            active={active}
            onRangeChange={setCategoryRange}
          />
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Top 3 Expense Category",
          value: topRange,
          onChange: setTopRange,
        }}
        path="/meta-for-expense/top-categories"
        params={{ days: topRange }}
        parse={groups}
        active={active}
      >
        {(rows) => (
          <ExpenseReportRankings
            kind="category"
            rows={rows}
            range={topRange}
            active={active}
            onRangeChange={setTopRange}
          />
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Most Expensive Events",
          value: eventRange,
          onChange: setEventRange,
        }}
        path="/meta-for-expense/top-events"
        params={{ days: eventRange }}
        parse={groups}
        active={active}
      >
        {(rows) => (
          <ExpenseReportRankings
            kind="event"
            rows={rows}
            range={eventRange}
            active={active}
            onRangeChange={setEventRange}
          />
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Expense Overview",
          value: chartRange,
          onChange: (value) => {
            if (value !== "thisMonthVsLastMonth") setChartRange(value);
          },
          kind: "chart",
        }}
        path="/meta-for-expense/expense-trend"
        params={{ range: chartRange }}
        parse={trend}
        active={active}
        height={360}
      >
        {(rows) => (
          <ExpenseComparisonChart
            points={rows.map((current) => ({
              label: current.label,
              current,
            }))}
            hasData={rows.some((r) => r.value > 0)}
            range={chartRange}
            active={active}
            onRangeChange={setChartRange}
          />
        )}
      </RemoteReport>
    </ScrollView>
  );
}
