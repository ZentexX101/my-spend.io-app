// Composes the Home dashboard sections and handles temporary feature actions.
import HomeBalanceSummary from "@/components/Home/HomeBalanceSummary";
import HomeFeatureGrid from "@/components/Home/HomeFeatureGrid";
import HomeHeader from "@/components/Home/HomeHeader";
import { useAuth } from "@/providers/AuthContexProvider";
import type { HomeFeature } from "@/types/Home";
import { HOME_FEATURES, HOME_PREVIEW } from "@/utils/constants/home";
import { Alert, ScrollView, View } from "react-native";

const HomeDashboard = () => {
  const { user } = useAuth();

  const handleFeaturePress = (feature: HomeFeature) => {
    Alert.alert(
      `${feature.label} feature`,
      `${feature.label} screen will be connected next.`,
    );
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-8"
      >
        <HomeHeader
          user={user}
          balance={HOME_PREVIEW.balance}
          dateRange={HOME_PREVIEW.dateRange}
        />

        <View className="-mt-9 px-4">
          <HomeBalanceSummary
            income={HOME_PREVIEW.income}
            expense={HOME_PREVIEW.expense}
          />
        </View>

        <View className="px-4 pt-4">
          <HomeFeatureGrid
            features={HOME_FEATURES}
            onFeaturePress={handleFeaturePress}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default HomeDashboard;
