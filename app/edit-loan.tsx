// Resolves the selected session Loan; Set Alert reuses this editor's alert substep.
import CommonButton from "@/components/CommonButton";
import EditLoanSheet from "@/components/Loan/EditLoanSheet";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditLoanRoute() {
  const { id, alerts } = useLocalSearchParams<{
    id?: string | string[];
    alerts?: string | string[];
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entries } = useLoanPreview();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/loan");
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
  return (
    <EditLoanSheet
      key={entry.id}
      entry={entry}
      initiallyEditAlerts={
        (Array.isArray(alerts) ? alerts[0] : alerts) === "true"
      }
      onClose={close}
    />
  );
}
