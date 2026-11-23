import DataRegion from "@/components/ui/DataRegion";
import TransactionDetailsLoading from "@/components/Transactions/TransactionDetailsLoading";
import { useSavedSubscription } from "@/hooks/useSubscriptionData";
// Resolves a server record by ID and exports its saved fields as PDF.
import CommonButton from "@/components/CommonButton";
import SubscriptionSummary from "@/components/Subscription/SubscriptionSummary";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionSummaryPage from "@/components/Transactions/TransactionSummaryPage";
import { subscriptionEntryToDraft } from "@/utils/subscription";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
export default function SubscriptionDetailsContent() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entry, loading, error, refetch } = useSavedSubscription(
    Array.isArray(id) ? id[0] : id,
  );
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/subscription");
  if (
    (!entry ||
      (error as { response?: { status?: number } } | null)?.response?.status ===
        404) &&
    (loading || error)
  )
    return (
      <TransactionDetailsLoading
        title="Subscription Details"
        onBack={back}
        loading={loading}
        error={error}
        retry={refetch}
      />
    );
  if (!entry)
    return (
      <View
        className="flex-1 justify-center gap-4 bg-white px-5"
        style={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left + 20,
          paddingRight: insets.right + 20,
        }}
      >
        <TransactionEmptyState message="This Subscription is no longer available." />
        <CommonButton buttonText="Back to Subscriptions" onPressFunc={back} />
      </View>
    );
  return (
    <TransactionSummaryPage
      notifications
      refreshScopes={[
        ["subscriptions", "detail", entry.id],
        ["subscriptionAlarms"],
      ]}
      title="Subscription Details"
      primaryLabel="Download"
      secondaryLabel="Done"
      pdf={{ kind: "Subscription", entry }}
      onBack={back}
      onHome={() => router.dismissTo("/(tabs)/home")}
      onAddExpense={() => router.push("/add-transaction")}
    >
      {!!error && <DataRegion error={error} retry={refetch} />}
      <SubscriptionSummary
        title="Subscription Summary"
        draft={subscriptionEntryToDraft(entry)}
        alert={entry.alert}
      />
    </TransactionSummaryPage>
  );
}
