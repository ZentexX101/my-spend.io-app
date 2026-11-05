// Looks up an Income by ID; no financial fields are serialized into the URL.
import IncomeDetailsScreen from "@/components/Income/IncomeDetailsScreen";
import IncomeMissingState from "@/components/Income/IncomeMissingState";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

export default function IncomeDetailsRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const focused = useIsFocused();
  const { entries } = useIncomePreview();
  const { showInfo } = useAlertDialog();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/income");
  if (!entry) return <IncomeMissingState onBack={goBack} />;
  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      {focused && <StatusBar style="dark" />}
      <IncomeDetailsScreen
        entry={entry}
        onBack={goBack}
        onOptions={() =>
          showInfo(
            "Use the Income Log row menu to edit or delete this entry.",
            "Income options",
          )
        }
        onDownload={() =>
          showInfo(
            "Income export is not connected yet. No file has been saved. We will choose PNG or PDF before implementing export.",
            "Export coming next",
          )
        }
        onHome={() => router.dismissTo("/(tabs)/home")}
        onAddExpense={() => router.push("/add-transaction")}
      />
    </SafeAreaView>
  );
}
