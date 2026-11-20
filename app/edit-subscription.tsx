import DataRegion from "@/components/ui/DataRegion";
import { useSavedSubscription } from "@/hooks/useSubscriptionData";
// Looks up a server Subscription by ID; draft changes stay private until Save.
import CommonButton from "@/components/CommonButton";
import EditSubscriptionSheet from "@/components/Subscription/EditSubscriptionSheet";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
export default function EditSubscriptionRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entry, loading, error, refetch } = useSavedSubscription(
    Array.isArray(id) ? id[0] : id,
  );
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/subscription");
  if (loading || error)
    return (
      <View className="flex-1 bg-white p-5" style={{ paddingTop: insets.top }}>
        <CommonButton buttonText="Back to Subscriptions" onPressFunc={close} />
        <DataRegion loading={loading} error={error} retry={refetch} />
      </View>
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
        <CommonButton buttonText="Back to Subscriptions" onPressFunc={close} />
      </View>
    );
  return <EditSubscriptionSheet key={entry.id} entry={entry} onClose={close} />;
}
