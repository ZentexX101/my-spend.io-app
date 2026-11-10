// Resolves a session record by ID and exports the shared summary as PNG.
import CommonButton from "@/components/CommonButton";
import SubscriptionSummary from "@/components/Subscription/SubscriptionSummary";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionSummaryPage from "@/components/Transactions/TransactionSummaryPage";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import { subscriptionEntryToDraft } from "@/utils/subscription";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
export default function SubscriptionDetailsRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { entries } = useSubscriptionPreview();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/subscription");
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
      title="Subscription Details"
      primaryLabel="Download"
      secondaryLabel="Done"
      exportName={`${entry.serviceName}_Subscription_Summary`}
      onBack={back}
      onHome={() => router.dismissTo("/(tabs)/home")}
      onAddExpense={() => router.push("/add-transaction")}
    >
      <SubscriptionSummary
        title="Subscription Summary"
        draft={subscriptionEntryToDraft(entry)}
        alert={entry.alert}
      />
    </TransactionSummaryPage>
  );
}
