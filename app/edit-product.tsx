// Resolves a session Product by ID; route parameters never contain its draft/files.
import CommonButton from "@/components/CommonButton";
import EditProductSheet from "@/components/Product/EditProductSheet";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useProductPreview } from "@/hooks/useProductPreview";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditProductRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entries } = useProductPreview();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/product");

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
