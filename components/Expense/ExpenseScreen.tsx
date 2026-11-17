import { monthRange } from "@/utils/budget";
import { useCatalogOptions } from "@/providers/CatalogProvider";
// Expense-specific state feeds the shared log UI; all actions are session-local.
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import AlertChannelBadges from "@/components/Transactions/AlertChannelBadges";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import ExpenseOverview from "@/components/Expense/ExpenseOverview";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { EXPENSE_CATEGORY_OPTIONS as DEFAULT_EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import UpcomingAlertSection, {
  type UpcomingAlertItem,
} from "@/components/Transactions/UpcomingAlertSection";
import {
  canManageTransactionAlerts,
  getAlertRowTimestamp,
} from "@/utils/alert";
import {
  buildExpensePreviewOverview,
  filterExpenseEntries,
} from "@/utils/expense";
import { toDateOnly } from "@/utils/date";
import { useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function ExpenseScreen() {
  const EXPENSE_CATEGORY_OPTIONS = useCatalogOptions("Expense", DEFAULT_EXPENSE_CATEGORY_OPTIONS);
  const router = useRouter();
  const { budgetMonth, budgetCategory } = useLocalSearchParams<{ budgetMonth?: string; budgetCategory?: string }>();
  const initialFilters = useMemo(() => {
    if (!budgetMonth) return undefined;
    try { return { ...monthRange(budgetMonth), categories: budgetCategory ? [budgetCategory] : [] }; } catch { return undefined; }
  }, [budgetMonth, budgetCategory]);
  const { entries, deleteExpense } = useExpensePreview();
  const { entries: incomes } = useIncomePreview();
  const { showInfo } = useAlertDialog();
  // Current month is a fixture, not the backend's date-range/statistics contract.
  const period = useMemo(() => {
    const now = new Date();
    const startDate = toDateOnly(
      new Date(now.getFullYear(), now.getMonth(), 1),
    );
    const endDate = toDateOnly(
      new Date(now.getFullYear(), now.getMonth() + 1, 0),
    );
    return {
      startDate,
      endDate,
      label: now.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    };
  }, []);
  const overview = useMemo(
    () => buildExpensePreviewOverview(entries, incomes, period),
    [entries, incomes, period],
  );
  const upcomingAlerts = useMemo<UpcomingAlertItem[]>(
    () =>
      entries.flatMap((entry) => {
        if (!canManageTransactionAlerts("expense", entry.paymentMethod))
          return [];
        if (entry.alert?.kind !== "custom" || !entry.alert.custom) return [];

        return entry.alert.custom.rows.flatMap((row) => {
          const scheduledAt = getAlertRowTimestamp(row);
          if (scheduledAt === null || (!row.call && !row.sms && !row.email))
            return [];

          return [
            {
              id: `${entry.id}:${row.id}`,
              title: entry.name,
              subtitle: `Payment reminder · ${entry.paymentMethod}`,
              scheduledAt,
            },
          ];
        });
      }),
    [entries],
  );
  const onAdd = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "expense" },
    });
  return (
    <TransactionHistoryScreen
      initialFilters={initialFilters}
      entity="Expense"
      canManageAlert={(entry) =>
        canManageTransactionAlerts("expense", entry.paymentMethod)
      }
      entries={entries}
      categoryOptions={EXPENSE_CATEGORY_OPTIONS}
      filterEntries={filterExpenseEntries}
      overview={
        <>
          <ExpenseOverview
            data={overview}
            onAdd={onAdd}
            onReports={() =>
              showInfo(
                "Expense reports are not connected yet.",
                "Reports coming next",
              )
            }
            onDateRange={() =>
              showInfo(
                "Overview date selection is not connected yet. Log date filters work independently.",
                "Overview period",
              )
            }
            onBalanceInfo={() =>
              showInfo(
                "Income minus expenses in the overview period. These are local preview values; log filters do not change the overview.",
                "Expense balance",
              )
            }
          />
          <UpcomingAlertSection
            alerts={upcomingAlerts}
            alertType="expense"
            categoryLabel="Expenses"
            emptyMessage="You don't have any payment alerts yet."
          />
        </>
      }
      renderEntry={(entry, onActions) => (
        <TransactionLogRow
          title={entry.name}
          date={entry.date}
          amount={entry.amount}
          expense
          titleAccessory={
            canManageTransactionAlerts("expense", entry.paymentMethod) ? (
              <AlertChannelBadges alert={entry.alert} />
            ) : undefined
          }
          icon={<ExpenseCategoryIcon category={entry.category} />}
          onActions={(anchor) => onActions(entry, anchor)}
        />
      )}
      emptyState={<TransactionEmptyState log message="No Expense" />}
      onAdd={onAdd}
      onEdit={(id) =>
        router.push({ pathname: "/edit-expense", params: { id } })
      }
      onDetails={(id) =>
        router.push({ pathname: "/expense-details", params: { id } })
      }
      onDelete={deleteExpense}
    />
  );
}
