// Expense-specific state feeds the shared log UI; all actions are session-local.
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import ExpenseOverview from "@/components/Expense/ExpenseOverview";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import {
  buildExpensePreviewOverview,
  filterExpenseEntries,
} from "@/utils/expense";
import { toDateOnly } from "@/utils/date";
import { useMemo } from "react";
import { useRouter } from "expo-router";

export default function ExpenseScreen() {
  const router = useRouter();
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
  const onAdd = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "expense" },
    });
  return (
    <TransactionHistoryScreen
      entity="Expense"
      entries={entries}
      categoryOptions={EXPENSE_CATEGORY_OPTIONS}
      filterEntries={filterExpenseEntries}
      overview={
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
      }
      renderEntry={(entry, onActions) => (
        <TransactionLogRow
          title={entry.name}
          date={entry.date}
          amount={entry.amount}
          expense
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
