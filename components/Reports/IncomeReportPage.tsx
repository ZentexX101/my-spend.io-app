import useScreenRefresh from "@/hooks/useScreenRefresh";
import ScalePressable from "@/components/ui/ScalePressable";
import ReportListModal from "./ReportListModal";
import { INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
// Income retains its accepted entry/chart UI while each region reads its dedicated server metadata.
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import IncomeReportChart from "@/components/Reports/IncomeReportChart";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import RemoteReport from "./RemoteReport";
import {
  groups,
  summary as parseSummary,
  trend as parseTrend,
} from "@/api/apis/reportService";

import { useReportMoney } from "@/hooks/useReportMoney";
import { type ChartReportRange, type ReportRange } from "@/utils/reports";

import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";

export default function IncomeReportPage({ active }: { active: boolean }) {
  const formatIncomeAmount = useReportMoney();
  const refresh = useScreenRefresh([{ queryKey: ["reports"], exact: false }], active);
  const [allOpen, setAllOpen] = useState(false);

  const moneyOrEmpty = (value: number | null) =>
    value === null ? "N/A" : formatIncomeAmount(value);
  const [chartRange, setChartRange] = useState<ChartReportRange>("7");
  const [categoryRange, setCategoryRange] = useState<ReportRange>("7");
  useEffect(() => {
    setAllOpen(false);
  }, [active, categoryRange]);
  return (
    <ScrollView
      refreshControl={refresh.control}
      alwaysBounceVertical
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
      {refresh.feedback}
      <RemoteReport
        path="/meta-for-income/summary"
        active={active}
        parse={(value) => {
          const d = parseSummary(value, [
            "totalIncome",
            "totalExpense",
            "averageDailyIncomes",
            "averageMonthlyIncomes",
          ]);
          return {
            income: d.totalIncome,
            expense: d.totalExpense,
            daily: d.averageDailyIncomes,
            monthly: d.averageMonthlyIncomes,
          };
        }}
      >
        {(summary) => (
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
        )}
      </RemoteReport>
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
            kind="chart"
            onChange={(value) => {
              if (value !== "thisMonthVsLastMonth") setChartRange(value);
            }}
          />
        </View>

        <RemoteReport
          path="/meta-for-income/income-trend"
          params={{ range: chartRange }}
          parse={parseTrend}
          active={active}
          height={330}
        >
          {(points) => (
            <IncomeReportChart
              points={points}
              hasData={points.some((p) => p.value > 0)}
              range={chartRange}
              active={active}
            />
          )}
        </RemoteReport>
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

        <RemoteReport
          path="/meta-for-income/top-categories"
          params={{ days: categoryRange }}
          parse={groups}
          active={active}
        >
          {(all) => {
            const categories = all.slice(0, 3);
            return (
              <>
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
                          key={category.id}
                          className="flex-row items-center gap-2 rounded-lg border border-inputFieldBorder p-2"
                        >
                          <IncomeSourceIcon
                            source={{
                              ...INCOME_SOURCE_OPTIONS.find(
                                (c) =>
                                  c.name.toLowerCase() ===
                                  category.name.toLowerCase(),
                              ),
                              id: category.id,
                              name: category.name,
                              color: category.color,
                            }}
                            size={32}
                          />

                          <View className="min-w-0 flex-1 gap-1">
                            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                              {category.name}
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
                {all.length > 3 && (
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel="See all Income categories"
                    disabled={!active}
                    onPress={() => setAllOpen(true)}
                    className="min-h-11 items-end justify-center"
                  >
                    <Text className="text-xs text-primaryGray underline">
                      See all
                    </Text>
                  </ScalePressable>
                )}
                <ReportListModal
                  title="All Income Categories"
                  visible={active && allOpen}
                  onClose={() => setAllOpen(false)}
                >
                  <View className="gap-3">
                    {all.map((row, index) => (
                      <View
                        key={row.id}
                        className="min-h-14 flex-row items-center gap-2 rounded-lg border border-inputFieldBorder p-2"
                      >
                        <IncomeSourceIcon
                          source={{
                            ...INCOME_SOURCE_OPTIONS.find(
                              (c) =>
                                c.name.toLowerCase() === row.name.toLowerCase(),
                            ),
                            id: row.id,
                            name: row.name,
                            color: row.color,
                          }}
                        />
                        <Text className="min-w-0 flex-1 text-xs text-primaryBlack">
                          {index + 1}. {row.name}
                        </Text>
                        <Text className="text-xs text-primaryBlack">
                          {formatIncomeAmount(row.amount)}
                          {row.change === null
                            ? ""
                            : row.change === "New"
                              ? " - New"
                              : " - " + row.change.toFixed(1) + "%"}
                        </Text>
                      </View>
                    ))}
                  </View>
                </ReportListModal>
              </>
            );
          }}
        </RemoteReport>
      </View>
    </ScrollView>
  );
}
