import { useHomeStats } from "@/hooks/useHomeStats";
import usePullToRefresh from "@/hooks/usePullToRefresh";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { formatLocalMoney, monthKey } from "@/utils/budget";
import HomePlanningSummary from "@/components/Home/HomePlanningSummary";
// Composes Home sections and opens implemented feature routes.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import HomeBalanceSummary from "@/components/Home/HomeBalanceSummary";
import HomeFeatureGrid from "@/components/Home/HomeFeatureGrid";
import CommonButton from "@/components/CommonButton";
import HomeHeader from "@/components/Home/HomeHeader";
import HomeSubscriptionTrackingSection from "@/components/Home/HomeSubscriptionTrackingSection";
import { HomeUpcomingAlert } from "@/components/Home/HomeUpcomingAlert";
import { HomePromoBanner } from "@/components/Home/HomePromoBanner";
import HomeRecentExpenses from "@/components/Home/HomeRecentExpenses";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { HomeFeature } from "@/types/Home";
import { HOME_FEATURES } from "@/utils/constants/home";
import {
  loadIncomeReportModule,
  loadExpenseReportModule,
  loadProductReportModule,
  loadSubscriptionReportModule,
} from "@/utils/reportModules";
import { Platform, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_OVERLAY_HEIGHT = 72;

const HomeDashboard = () => {
  const homeStats = useHomeStats();
  const { user } = useAuth();
  const { showInfo } = useAlertDialog();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const isOpeningFeatureRef = useRef(false);
  const queryClient = useQueryClient();
  const refreshHome = useCallback(async () => {
    const account = user?.userId;
    if (!account) return;

    // Refresh only reads displayed on Home; leave logs, reports and alarms alone.
    const keys: QueryKey[] = [
      ["homeStats", account, "", ""],
      ["latestAlarm", account],
      ["subscriptions", account, "collection"],
      ["expenses", account, "collection"],
      ["promos", "mobile"],
      ["budgets", account, monthKey(), "summary"],
      ["notes", account, "list", { page: 1, limit: 4 }],
    ];
    await Promise.all(
      keys.map((queryKey) =>
        queryClient.refetchQueries(
          { queryKey, exact: true, type: "active" },
          { cancelRefetch: false },
        ),
      ),
    );
  }, [queryClient, user?.userId]);
  const { refreshing, onRefresh } = usePullToRefresh(refreshHome);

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

  return (
    <View className="flex-1 bg-homeHeader">
      <ScrollView
        className="flex-1 bg-homeHeader"
        alwaysBounceVertical
        // HomeScreen owns safe-area padding. Avoid a second native top inset.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        automaticallyAdjustsScrollIndicatorInsets={false}
        // Suppress Android edge stretch; keep the separate pull-to-refresh control.
        overScrollMode={Platform.OS === "android" ? "never" : undefined}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#00A46B"]}
            tintColor="#00A46B"
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <HomeHeader
          balanceLoading={homeStats.isPending || homeStats.isFetching}
          user={user}
          balance={
            homeStats.data
              ? formatLocalMoney(
                  homeStats.data.remainingBalance,
                  user?.currency,
                )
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

        {/* Only exposed top backing is green; lower content/bottom spacing stay white. */}
        <View
          className="grow bg-white"
          style={{ paddingBottom: bottom + TAB_BAR_OVERLAY_HEIGHT + 16 }}
        >
          <View className="-mt-9 px-[20px]">
            <HomeBalanceSummary
              incomeLoading={homeStats.isPending || homeStats.isFetching}
              income={
                homeStats.data
                  ? formatLocalMoney(homeStats.data.totalIncome, user?.currency)
                  : "Unavailable"
              }
              expenseLoading={homeStats.isPending || homeStats.isFetching}
              expense={
                homeStats.data
                  ? formatLocalMoney(
                      homeStats.data.totalExpense,
                      user?.currency,
                    )
                  : "Unavailable"
              }
            />
          </View>

          <View className="px-[20px] pt-4">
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

          <View className="gap-4 px-[20px] pt-5">
            <HomeUpcomingAlert />

            <HomeSubscriptionTrackingSection />
            <HomePromoBanner />
            <HomePlanningSummary />
            <HomeRecentExpenses />
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

export default HomeDashboard;
