import DataRegion from "@/components/ui/DataRegion";
import { useSavedProduct } from "@/hooks/useProductData";
// Loads a server Product by ID; route params never contain financial data or files.
import CommonButton from "@/components/CommonButton";
import ProductDetailsScreen from "@/components/Product/ProductDetailsScreen";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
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
  const { entry, loading, error, refetch } = useSavedProduct(
    Array.isArray(id) ? id[0] : id,
  );

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/product");

  if ((!entry || (error as { response?: { status?: number } } | null)?.response?.status === 404) && (loading || error))
    return (
      <View className="flex-1 bg-white p-5" style={{ paddingTop: insets.top }}>
        <CommonButton buttonText="Back to Products" onPressFunc={goBack} />
        <DataRegion
          loading={loading}
          error={error}
          retry={() => {
            refetch();
          }}
        />
      </View>
    );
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
