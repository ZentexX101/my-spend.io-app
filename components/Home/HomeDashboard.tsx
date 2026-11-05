// Composes the Home dashboard sections and handles temporary feature actions.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import HomeBalanceSummary from "@/components/Home/HomeBalanceSummary";
import HomeFeatureGrid from "@/components/Home/HomeFeatureGrid";
import HomeHeader from "@/components/Home/HomeHeader";
import { HomeSubscriptionTracking } from "@/components/Home/HomeSubscriptionTracking";
import { HomeUpcomingAlert } from "@/components/Home/HomeUpcomingAlert";
import { HomePromoBanner } from "@/components/Home/HomePromoBanner";
import { HomeRecentExpensesEmpty } from "@/components/Home/HomeRecentExpensesEmpty";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { HomeFeature, HomeSubscription } from "@/types/Home";
import { HOME_FEATURES, HOME_PREVIEW } from "@/utils/constants/home";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_OVERLAY_HEIGHT = 72;

const HomeDashboard = () => {
  const { user } = useAuth();
  const { showInfo } = useAlertDialog();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const isOpeningFeatureRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      isOpeningFeatureRef.current = false;

      const task = requestIdleCallback(
        () => {
          router.prefetch("/income");
          router.prefetch("/expense");
        },
        { timeout: 1000 },
      );

      return () => cancelIdleCallback(task);
    }, [router]),
  );

  const showComingSoon = (featureName: string) => {
    showInfo(
      `${featureName} screen will be connected next.`,
      `${featureName} feature`,
    );
  };

  const handleFeaturePress = (feature: HomeFeature) => {
    if (feature.id === "income" || feature.id === "expense") {
      if (isOpeningFeatureRef.current) return;

      isOpeningFeatureRef.current = true;
      router.navigate(feature.id === "income" ? "/income" : "/expense");
      return;
    }

    showComingSoon(feature.label);
  };

  const handleSubscriptionPress = (subscription: HomeSubscription) => {
    showComingSoon(subscription.name);
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: bottom + TAB_BAR_OVERLAY_HEIGHT + 16,
        }}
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

        <View className="gap-4 px-4 pt-5">
          <HomeUpcomingAlert
            alert={HOME_PREVIEW.upcomingAlert}
            onPress={() => showComingSoon("Upcoming Alert")}
            onSeeAll={() => showComingSoon("Alerts")}
          />

          <HomeSubscriptionTracking
            subscriptions={HOME_PREVIEW.subscriptions}
            onSubscriptionPress={handleSubscriptionPress}
            onSeeAll={() => showComingSoon("Subscriptions")}
          />
          <HomePromoBanner
            promo={HOME_PREVIEW.promo}
            onPress={() => showComingSoon("Promotion")}
          />
          <HomeRecentExpensesEmpty
            onAddExpense={() => router.push("/add-transaction")}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default HomeDashboard;
