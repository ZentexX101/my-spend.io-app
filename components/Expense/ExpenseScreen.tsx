import useReadFetching from "@/hooks/useReadFetching";
import useLogParams from "@/hooks/useLogParams";
// Expense log uses server filters; Overview uses its independent aggregate range.
import { useMemo, useState, useCallback } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useExpenseLog } from "@/hooks/useExpenseData";
import { useHomeStats } from "@/hooks/useHomeStats";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { expenseRecord, type ExpenseParams } from "@/api/apis/expenseService";
import type { IncomeLogFilters } from "@/types/Income";
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import ExpenseOverview from "@/components/Expense/ExpenseOverview";
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import DataRegion from "@/components/ui/DataRegion";
import OverviewRangePicker from "@/components/ui/OverviewRangePicker";
import {
  canManageTransactionAlerts,
  getAlertRowTimestamp,
} from "@/utils/alert";
import { monthRange } from "@/utils/budget";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import AlertChannelBadges from "@/components/Transactions/AlertChannelBadges";
export default function ExpenseScreen() {
  const { showInfo } = useAlertDialog();
  const { budgetMonth, budgetCategory } = useLocalSearchParams<{
    budgetMonth?: string;
    budgetCategory?: string;
  }>();
  const initialFilters = useMemo(() => {
    try {
      return budgetMonth
        ? {
            ...monthRange(budgetMonth),
            categories: budgetCategory ? [budgetCategory] : [],
          }
        : undefined;
    } catch {
      return undefined;
    }
  }, [budgetMonth, budgetCategory]);
  const router = useRouter();
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const { entries, deleteExpense, loading: initialLoading, error, refetch } =
    useExpensePreview();
  const fetching = useReadFetching([["expenses", "collection"], ["expenseAlarms"]]);
  const loading = initialLoading || fetching;
  const [params, setParams] = useLogParams<ExpenseParams>({ page: 1 });
  const log = useExpenseLog(params);
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [picker, setPicker] = useState(false);
  const stats = useHomeStats(range.startDate, range.endDate);
  const change = useCallback(
    (filters: IncomeLogFilters, search: string) =>
      setParams({
        page: 1,
        startDate: filters.startDate,
        endDate: filters.endDate,
        categories: filters.categories.join(","),
        transactionMethods: filters.method,
        searchText: search,
      }),
    [setParams],
  );
  const rows = (log.data?.expenses || []).map(
    (row) =>
      entries.find((entry) => entry.id === row.expenseId) ||
      expenseRecord(row, categories),
  );
  const alerts = useMemo(
    () =>
      entries.flatMap((entry) =>
        (entry.alert?.custom?.rows || []).flatMap((row) => {
          const scheduledAt = getAlertRowTimestamp(row);
          return scheduledAt === null
            ? []
            : [
                {
                  id: row.id,
                  title: entry.name,
                  subtitle: "Payment reminder",
                  scheduledAt,
                },
              ];
        }),
      ),
    [entries],
  );
  const data = stats.data;
  const overview = {
    periodLabel: data?.dateRange
      ? data.dateRange.startDate.slice(0, 10) +
        " - " +
        data.dateRange.endDate.slice(0, 10)
      : "",
    income: data?.totalIncome || 0,
    expense: data?.totalExpense || 0,
    balance: data?.remainingBalance || 0,
    topCategories: (data?.topCategories || []).map((row) => ({
      category: categories.find((item) => item.name === row.category) || {
        id: row.category,
        name: row.category,
      },
      amount: row.amount,
      changePercent: row.change ?? null,
    })),
  };
  const add = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "expense" },
    });
  return (
    <>
      <TransactionHistoryScreen
        initialFilters={initialFilters}
        entity="Expense"
        entries={rows}
        categoryOptions={categories}
        filterEntries={(rows) => rows}
        onAdd={add}
        onEdit={(id) =>
          router.push({ pathname: "/edit-expense", params: { id } })
        }
        onDetails={(id) =>
          router.push({ pathname: "/expense-details", params: { id } })
        }
        onDelete={deleteExpense}
        canManageAlert={(entry) =>
          canManageTransactionAlerts("expense", entry.paymentMethod)
        }
        overview={
          <>
            <DataRegion
              loading={stats.isPending || stats.isFetching}
              keepContentWhileLoading
              error={stats.error}
              retry={() => {
                void stats.refetch();
              }}
            >
              <ExpenseOverview
                loading={stats.isPending || stats.isFetching}
                onBalanceInfo={() =>
                  showInfo(
                    "Income minus expenses in the selected overview period. Log filters do not change this balance.",
                    "Expense balance",
                  )
                }
                data={overview}
                onAdd={add}
                onReports={() =>
                  router.push({
                    pathname: "/reports",
                    params: { tab: "expense" },
                  })
                }
                onDateRange={() => setPicker(true)}
              />
            </DataRegion>
            <DataRegion loading={loading} error={error} retry={refetch}>
              <UpcomingAlertSection
                alerts={alerts}
                alertType="expense"
                categoryLabel="Expenses"
                emptyMessage="You don't have any payment alerts yet."
              />
            </DataRegion>
          </>
        }
        renderEntry={(entry, onActions) => (
          <TransactionLogRow
            expense
            title={entry.name}
            titleAccessory={<AlertChannelBadges alert={entry.alert} />}
            amount={entry.amount}
            date={entry.date}
            icon={<ExpenseCategoryIcon category={entry.category} />}
            onActions={(anchor) => onActions(entry, anchor)}
          />
        )}
        remote={{
          refreshScope: ["expenses", "log", log.request],
          refreshScopes: [["homeStats", range.startDate, range.endDate]],
          loading: log.isPending || log.isFetching,
          error: log.error,
          retry: () => {
            void log.refetch();
          },
          page: params.page ?? 1,
          total: log.total,
          pageSize: 10,
          fetching: log.isFetching,
          onPageChange: (page) =>
            setParams((current) => ({ ...current, page })),
          overlayOpen: picker,
          onChange: change,
        }}
      />
      {picker && (
        <OverviewRangePicker
          value={range}
          onClose={() => setPicker(false)}
          onApply={(next) => {
            setRange(next);
            setPicker(false);
          }}
        />
      )}
    </>
  );
}
