// Reuses ranked rows for Expense categories/events, including complete See-all lists.
import ExpenseEventIcon from "@/assets/icons/transactions/expense-report-event.svg";
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import ReportListModal from "@/components/Reports/ReportListModal";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ScalePressable from "@/components/ui/ScalePressable";
import type { ExpenseReportGroup } from "@/utils/expenseReports";
import { useReportMoney } from "@/hooks/useReportMoney";
import type { ReportRange } from "@/utils/reports";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

function RankingRow({ row, rank }: { row: ExpenseReportGroup; rank: number }) {
  const formatIncomeAmount = useReportMoney();

  const change = row.change;
  const increased =
    change === "New" || (typeof change === "number" && change > 0);
  const color = increased
    ? "text-validationError"
    : change === 0
      ? "text-primaryGray"
      : "text-primaryGreen";
  return (
    <View className="min-h-[59px] flex-row items-center gap-2 rounded-lg border border-inputFieldBorder p-2">
      {row.category ? (
        <ExpenseCategoryIcon category={row.category} />
      ) : (
        <ExpenseEventIcon />
      )}
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
          {row.name}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          Top {rank}
        </Text>
      </View>
      <View className="max-w-[45%] items-end gap-1">
        <Text className="text-right font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
          {formatIncomeAmount(row.amount)}
        </Text>
        {change !== null && (
          <View className="flex-row items-center gap-1">
            {typeof change === "number" && change !== 0 && (
              <IncomeIcon
                name={change > 0 ? "caret-up" : "caret-down"}
                size={10}
                className={color}
              />
            )}
            <Text
              accessibilityLabel={
                typeof change === "number"
                  ? `${change.toFixed(1)} percent change`
                  : "New spending"
              }
              className={`font-PlusJakartaSans-Regular text-[10px] ${color}`}
            >
              {change === "New" ? "New" : `${Math.abs(change).toFixed(1)}%`}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function ExpenseReportRankings({
  kind,
  rows,
  range,
  active,
  onRangeChange,
}: {
  kind: "category" | "event";
  rows: ExpenseReportGroup[];
  range: ReportRange;
  active: boolean;
  onRangeChange: (range: ReportRange) => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);
  const title =
    kind === "category" ? "Top 3 Expense Category" : "Most Expensive Events";
  const renderRows = (list: ExpenseReportGroup[]) =>
    list.map((row, index) => (
      <RankingRow key={row.id} row={row} rank={index + 1} />
    ));
  return (
    <View className="gap-4 rounded-2xl border border-inputFieldBorder bg-white px-3 pb-4 pt-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
        >
          {title}
        </Text>
        <ReportRangeField
          title={`${title} period`}
          value={range}
          active={active}
          onChange={onRangeChange}
        />
      </View>
      {rows.length === 0 ? (
        <View className="min-h-[180px] items-center justify-center">
          <TransactionEmptyState
            message={
              kind === "category"
                ? "You do not have any Expense yet"
                : "No expense events in this period"
            }
          />
        </View>
      ) : (
        <View className="gap-3">
          {renderRows(rows.slice(0, 3))}
          {rows.length > 3 && (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={`See all ${kind === "category" ? "expense categories" : "expense events"}`}
              disabled={!active}
              onPress={() => setOpen(true)}
              className="min-h-11 items-end justify-center web:cursor-pointer"
            >
              {({ pressed }) => (
                <Text
                  className={`font-PlusJakartaSans-Regular text-xs underline ${pressed ? "text-primaryGreen" : "text-primaryGray"}`}
                >
                  See all
                </Text>
              )}
            </ScalePressable>
          )}
        </View>
      )}
      {open && active && (
        <ReportListModal
          title={
            kind === "category"
              ? "All Expense Categories"
              : "All Expense Events"
          }
          visible={open && active}
          onClose={() => setOpen(false)}
        >
          {renderRows(rows)}
        </ReportListModal>
      )}
    </View>
  );
}
