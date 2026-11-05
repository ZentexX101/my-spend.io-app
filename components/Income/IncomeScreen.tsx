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
import { INCOME_PREVIEW_PERIOD } from "@/utils/constants/income";
import { useMemo } from "react";
import { useRouter } from "expo-router";
export default function IncomeScreen() {
  const router = useRouter();
  const { entries, deleteIncome } = useIncomePreview();
  const { showInfo } = useAlertDialog();
  const overview = useMemo(
    () => buildIncomePreviewOverview(entries, INCOME_PREVIEW_PERIOD),
    [entries],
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
