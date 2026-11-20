import DataRegion from "@/components/ui/DataRegion";
import { useSavedLoan } from "@/hooks/useLoanData";
// Resolves the saved Loan; reminders use the independent shared manager.
import CommonButton from "@/components/CommonButton";
import EditLoanSheet from "@/components/Loan/EditLoanSheet";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditLoanRoute() {
  const { id } = useLocalSearchParams<{
    id?: string | string[];
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entry, loading, error, refetch } = useSavedLoan(
    Array.isArray(id) ? id[0] : id,
  );
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/loan");
  if (loading || error)
    return (
      <View className="flex-1 bg-white p-5" style={{ paddingTop: insets.top }}>
        <CommonButton buttonText="Back to Loans" onPressFunc={close} />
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
        <CommonButton buttonText="Back to Loans" onPressFunc={close} />
      </View>
    );
  return <EditLoanSheet key={entry.id} entry={entry} onClose={close} />;
}
