import DataRegion from "@/components/ui/DataRegion";
import { useSavedProduct } from "@/hooks/useProductData";
// Loads the server Product and linked alarm history independently of Log pagination.
import CommonButton from "@/components/CommonButton";
import EditProductSheet from "@/components/Product/EditProductSheet";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditProductRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entry, loading, error, refetch } = useSavedProduct(
    Array.isArray(id) ? id[0] : id,
  );

  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/product");

  if (loading || error)
    return (
      <View className="flex-1 bg-white p-5" style={{ paddingTop: insets.top }}>
        <CommonButton buttonText="Back to Products" onPressFunc={close} />
        <DataRegion
          loading={loading}
          error={error}
          retry={() => {
            refetch();
          }}
        />
      </View>
    );
  return entry ? (
    <EditProductSheet key={entry.id} entry={entry} onClose={close} />
  ) : (
    <View
      className="flex-1 justify-center gap-4 bg-white px-5"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <TransactionEmptyState message="This Product is no longer available." />
      <CommonButton buttonText="Back to Products" onPressFunc={close} />
    </View>
  );
}
