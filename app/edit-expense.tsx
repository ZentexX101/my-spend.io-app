import DataRegion from "@/components/ui/DataRegion";
import { useExpenseDetail } from "@/hooks/useExpenseData";
import { expenseRecord } from "@/api/apis/expenseService";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
// Opens the selected Expense Edit sheet without exposing its data in route params.
import EditExpenseSheet from "@/components/Expense/EditExpenseSheet";
import ExpenseMissingState from "@/components/Expense/ExpenseMissingState";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function EditExpenseRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const { entries, loading, error, refetch } = useExpensePreview();
  const query = useExpenseDetail(Array.isArray(id) ? id[0] : id);
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const localEntry = entries.find(
    (row) =>
      row.id === (Array.isArray(id) ? id[0] : id) &&
      row.id.startsWith("expense-preview-"),
  );
  const entry =
    localEntry ||
    (query.data
      ? {
          ...expenseRecord(query.data, categories),
          alert: entries.find((row) => row.id === query.data?.expenseId)?.alert,
        }
      : null);
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/expense");
  if (!localEntry && (query.isPending || query.error || loading || error))
    return (
      <DataRegion
        loading={query.isPending || loading}
        error={query.error || error}
        retry={() => {
          void query.refetch();
          refetch();
        }}
      />
    );
  return entry ? (
    <EditExpenseSheet key={entry.id} entry={entry} onClose={close} />
  ) : (
    <ExpenseMissingState onBack={close} />
  );
}
