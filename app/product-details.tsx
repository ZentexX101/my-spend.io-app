// Resolves a saved session Product; only its ID travels through navigation.
import CommonButton from "@/components/CommonButton";
import ProductDetailsScreen from "@/components/Product/ProductDetailsScreen";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useProductPreview } from "@/hooks/useProductPreview";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProductDetailsRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { entries } = useProductPreview();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/product");

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {focused && <StatusBar style="dark" />}
      {entry ? (
        <ProductDetailsScreen
          key={entry.id}
          entry={entry}
          onBack={goBack}
          onHome={() => router.dismissTo("/(tabs)/home")}
          onAddExpense={() => router.push("/add-transaction")}
        />
      ) : (
        <View
          className="flex-1 justify-center gap-4 px-5"
          style={{ paddingBottom: insets.bottom }}
        >
          <TransactionEmptyState message="This Product is no longer available." />
          <CommonButton buttonText="Back to Products" onPressFunc={goBack} />
        </View>
      )}
    </View>
  );
}
