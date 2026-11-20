import DataRegion from "@/components/ui/DataRegion";
import { useSavedLoan } from "@/hooks/useLoanData";
// Displays the latest saved Loan and exports its content-only summary as PNG.
import CommonButton from "@/components/CommonButton";
import LoanSummary from "@/components/Loan/LoanSummary";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionSummaryPage from "@/components/Transactions/TransactionSummaryPage";
import { loanEntryToDraft } from "@/utils/loan";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function LoanDetailsRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entry, loading, error, refetch } = useSavedLoan(
    Array.isArray(id) ? id[0] : id,
  );
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/loan");
  if (loading || error)
    return (
      <View className="flex-1 bg-white p-5" style={{ paddingTop: insets.top }}>
        <CommonButton buttonText="Back to Loans" onPressFunc={back} />
        <DataRegion loading={loading} error={error} retry={refetch} />
      </View>
    );
  if (!entry)
    return (
      <View
        className="flex-1 justify-center gap-4 bg-white"
        style={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left + 20,
          paddingRight: insets.right + 20,
        }}
      >
        <TransactionEmptyState message="This Loan is no longer available." />
        <CommonButton buttonText="Back to Loans" onPressFunc={back} />
      </View>
    );
  return (
    <TransactionSummaryPage
      title="Loan Details"
      primaryLabel="Download"
      secondaryLabel="Done"
      exportName={`${entry.loanName}_Loan_Summary`}
      onBack={back}
      onHome={() => router.dismissTo("/(tabs)/home")}
      onAddExpense={() => router.push("/add-transaction")}
    >
      <LoanSummary
        title="Loan Summary"
        draft={loanEntryToDraft(entry)}
        alert={entry.alert}
      />
    </TransactionSummaryPage>
  );
}
