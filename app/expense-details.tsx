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
  const { showInfo } = useAlertDialog();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/expense");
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
