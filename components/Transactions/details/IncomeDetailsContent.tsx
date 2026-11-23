import TransactionDetailsLoading from "@/components/Transactions/TransactionDetailsLoading";
import { useIncomeDetail } from "@/hooks/useIncomeData";
import { incomeRecord } from "@/utils/incomeApi";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
// Looks up an Income by ID; no financial fields are serialized into the URL.
import IncomeDetailsScreen from "@/components/Income/IncomeDetailsScreen";
import IncomeMissingState from "@/components/Income/IncomeMissingState";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

export default function IncomeDetailsContent() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const focused = useIsFocused();
  const query = useIncomeDetail(Array.isArray(id) ? id[0] : id);
  const sources = useCatalogOptions("Income", INCOME_SOURCE_OPTIONS);
  const entry = query.data ? incomeRecord(query.data, sources) : null;
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/income");
  if (
    (!entry ||
      (query.error as { response?: { status?: number } } | null)?.response
        ?.status === 404) &&
    (query.isPending || query.error)
  )
    return (
      <TransactionDetailsLoading
        title="Income Details"
        onBack={goBack}
        loading={query.isPending}
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (!entry) return <IncomeMissingState onBack={goBack} />;
  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      {focused && <StatusBar style="dark" />}
      <IncomeDetailsScreen
        entry={entry}
        onBack={goBack}
        onHome={() => router.dismissTo("/(tabs)/home")}
        onAddExpense={() => router.push("/add-transaction")}
      />
    </SafeAreaView>
  );
}
