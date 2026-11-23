// Keep the same flex body and fixed action regions while an ID detail is loading.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import DataRegion from "@/components/ui/DataRegion";
import DownloadSkeleton from "./DownloadSkeleton";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TransactionDetailsLoading({
  title,
  loading,
  error,
  retry,
  onBack,
}: {
  title: string;
  loading: boolean;
  error?: unknown;
  retry: () => void;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const focused = useIsFocused();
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
      <IncomePageHeader notifications title={title} onBack={onBack} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 24 }}
      >
        <DataRegion loading={loading} error={error} retry={retry} />
      </ScrollView>
      <View className="gap-3 bg-white px-5 pb-3 pt-3">
        {loading ? (
          <DownloadSkeleton />
        ) : (
          <CommonButton
            buttonText="Download"
            disabledCondition1
            onPressFunc={() => {}}
          />
        )}
        <CommonButton
          buttonText="Done"
          variant="secondary"
          onPressFunc={onBack}
        />
      </View>
      <View className="bg-white pt-9">
        <HomeBottomNavigation
          onHome={() => router.dismissTo("/(tabs)/home")}
          onAddExpense={() => router.push("/add-transaction")}
        />
      </View>
    </View>
  );
}
