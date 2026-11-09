// Income adapter for the shared history UI; its accepted filtering/navigation stays intact.
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import IncomeOverview from "@/components/Income/IncomeOverview";
import IncomeLogRow from "@/components/Income/IncomeLogRow";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import {
  buildIncomePreviewOverview,
  filterIncomeEntries,
  formatIncomeAmount,
} from "@/utils/income";
import { toDateOnly } from "@/utils/date";
import { useMemo } from "react";
import { useRouter } from "expo-router";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
export default function IncomeScreen() {
  const router = useRouter();
  const { entries, deleteIncome } = useIncomePreview();
  const { showInfo } = useAlertDialog();
  const period = useMemo(() => {
    const now = new Date();

    return {
      startDate: toDateOnly(new Date(now.getFullYear(), now.getMonth(), 1)),
      endDate: toDateOnly(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      label: now.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    };
  }, []);

  const overview = useMemo(
    () => buildIncomePreviewOverview(entries, period),
    [entries, period],
  );
  const onAdd = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "income" },
    });
  return (
    <TransactionHistoryScreen
      entity="Income"
      entries={entries}
      emptyState={
        <TransactionEmptyState log message="You don't have any income yet." />
      }
      filterEntries={filterIncomeEntries}
      overview={
        <IncomeOverview
          data={overview}
          formatAmount={formatIncomeAmount}
          onReports={() =>
            showInfo(
              "Income reports will be connected in its next checkpoint.",
              "Income reports",
            )
          }
          onDateRange={() =>
            showInfo(
              "Overview date range will be connected in its next checkpoint.",
              "Overview date range",
            )
          }
          onAdd={onAdd}
        />
      }
      renderEntry={(entry, onActions) => (
        <IncomeLogRow entry={entry} onActions={onActions} />
      )}
      onAdd={onAdd}
      onEdit={(id) => router.push({ pathname: "/edit-income", params: { id } })}
      onDetails={(id) =>
        router.push({ pathname: "/income-details", params: { id } })
      }
      onDelete={deleteIncome}
    />
  );
}
