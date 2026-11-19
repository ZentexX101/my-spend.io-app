import { useHomeStats } from "@/hooks/useHomeStats";
import { formatIncomeAmount } from "@/utils/income";
import HomePlanningSummary from "@/components/Home/HomePlanningSummary";
// Composes Home sections and opens implemented feature routes.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import HomeBalanceSummary from "@/components/Home/HomeBalanceSummary";
import HomeFeatureGrid from "@/components/Home/HomeFeatureGrid";
import CommonButton from "@/components/CommonButton";
import HomeHeader from "@/components/Home/HomeHeader";
import { HomeSubscriptionTracking } from "@/components/Home/HomeSubscriptionTracking";
import { HomeUpcomingAlert } from "@/components/Home/HomeUpcomingAlert";
import { HomePromoBanner } from "@/components/Home/HomePromoBanner";
import HomeRecentExpenses from "@/components/Home/HomeRecentExpenses";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { HomeFeature, HomeSubscription } from "@/types/Home";
import { HOME_FEATURES, HOME_PREVIEW } from "@/utils/constants/home";
import {
  loadIncomeReportModule,
  loadExpenseReportModule,
  loadProductReportModule,
  loadSubscriptionReportModule,
} from "@/utils/reportModules";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_OVERLAY_HEIGHT = 72;

const HomeDashboard = () => {
  const homeStats = useHomeStats();
  const { user } = useAuth();
  const { showInfo } = useAlertDialog();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const isOpeningFeatureRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      isOpeningFeatureRef.current = false;

      const incomeIdleHandle = requestIdleCallback(() => {
        void loadIncomeReportModule().catch(() => {
          // Optional preload failed; Reports can attempt loading normally.
        });
      });
      // Warm Expense modules too, without mounting charts or capturing draft data.
      const expenseIdleHandle = requestIdleCallback(() => {
        void loadExpenseReportModule().catch(() => {
          // A failed optional preload must not block Home or normal report entry.
        });
      });
      const productIdleHandle = requestIdleCallback(() => {
        void loadProductReportModule().catch(() => {});
      });

      const subscriptionIdleHandle = requestIdleCallback(() => {
        void loadSubscriptionReportModule().catch(() => {});
      });

      return () => {
        cancelIdleCallback(incomeIdleHandle);
        cancelIdleCallback(expenseIdleHandle);
        cancelIdleCallback(productIdleHandle);
        cancelIdleCallback(subscriptionIdleHandle);
      };
    }, []),
  );

  const showComingSoon = (featureName: string) => {
    showInfo(
      `${featureName} screen will be connected next.`,
      `${featureName} feature`,
    );
  };

  const handleFeaturePress = (feature: HomeFeature) => {
    if (
      feature.id === "income" ||
      feature.id === "expense" ||
      feature.id === "product" ||
      feature.id === "subscription" ||
      feature.id === "loan" ||
      feature.id === "alert" ||
      feature.id === "report" ||
      feature.id === "add" ||
      feature.id === "budget" ||
      feature.id === "notes"
    ) {
      if (isOpeningFeatureRef.current) return;
      isOpeningFeatureRef.current = true;

      const routes = {
        income: "/income",
        expense: "/expense",
        product: "/product",
        subscription: "/subscription",
        loan: "/loan",
        alert: "/notification",
        report: "/reports",
        add: "/categories",
        budget: "/budget",
        notes: "/notes",
      } as const;

      router.push(routes[feature.id]);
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
          balanceLoading={homeStats.isPending}
          user={user}
          balance={
            homeStats.data
              ? formatIncomeAmount(homeStats.data.remainingBalance)
              : homeStats.isPending
                ? "Loading..."
                : "Unavailable"
          }
          dateRange={
            homeStats.data?.dateRange
              ? homeStats.data.dateRange.startDate.slice(0, 10) +
                " - " +
                homeStats.data.dateRange.endDate.slice(0, 10)
              : ""
          }
        />

        <View className="-mt-9 px-4">
          <HomeBalanceSummary
            incomeLoading={homeStats.isPending}
            income={
              homeStats.data
                ? formatIncomeAmount(homeStats.data.totalIncome)
                : "Unavailable"
            }
            expenseLoading={homeStats.isPending}
            expense={
              homeStats.data
                ? formatIncomeAmount(homeStats.data.totalExpense)
                : "Unavailable"
            }
          />
        </View>

        <View className="px-4 pt-4">
          {homeStats.error && (
            <CommonButton
              variant="secondary"
              buttonText="Unable to refresh totals. Retry"
              onPressFunc={() => {
                void homeStats.refetch();
              }}
            />
          )}
          <HomeFeatureGrid
            features={HOME_FEATURES}
            onFeaturePress={handleFeaturePress}
          />
        </View>

        <View className="gap-4 px-4 pt-5">
          <HomeUpcomingAlert />

          <HomeSubscriptionTracking
            subscriptions={HOME_PREVIEW.subscriptions}
            onSubscriptionPress={handleSubscriptionPress}
            onSeeAll={() => showComingSoon("Subscriptions")}
          />
          <HomePromoBanner
            promo={HOME_PREVIEW.promo}
            onPress={() => showComingSoon("Promotion")}
          />
          <HomeRecentExpenses />
          <HomePlanningSummary />
        </View>
      </ScrollView>
    </View>
  );
};

export default HomeDashboard;
