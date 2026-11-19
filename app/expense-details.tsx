import DataRegion from "@/components/ui/DataRegion";
import { useExpenseDetail } from "@/hooks/useExpenseData";
import { expenseRecord } from "@/api/apis/expenseService";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
// Looks up an Expense by ID; no financial fields are serialized into the URL.
import ExpenseDetailsScreen from "@/components/Expense/ExpenseDetailsScreen";
import ExpenseMissingState from "@/components/Expense/ExpenseMissingState";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ExpenseDetailsRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const focused = useIsFocused();
  const { entries } = useExpensePreview();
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
  const { showInfo } = useAlertDialog();
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/expense");
  if (!localEntry && (query.isPending || query.error))
    return (
      <DataRegion
        loading={query.isPending}
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (!entry) return <ExpenseMissingState onBack={goBack} />;
  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      {focused && <StatusBar style="dark" />}
      <ExpenseDetailsScreen
        entry={entry}
        onBack={goBack}
        onDownload={() =>
          showInfo(
            "Expense export is not connected yet. No file has been saved. We will choose PNG or PDF before implementing export.",
            "Export coming next",
          )
        }
        onHome={() => router.dismissTo("/(tabs)/home")}
        onAddExpense={() => router.push("/add-transaction")}
      />
    </SafeAreaView>
  );
}
