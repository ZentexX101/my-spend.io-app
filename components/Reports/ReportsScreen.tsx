// Defers report controls and lazily prepares each report once per visit.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ReportSkeleton from "@/components/Reports/ReportSkeleton";
import ReportTabs, { REPORT_TABS } from "@/components/Reports/ReportTabs";
import {
  loadIncomeReportModule as loadIncomeReport,
  loadExpenseReportModule as loadExpenseReport,
  loadProductReportModule as loadProductReport,
  loadSubscriptionReportModule as loadSubscriptionReport,
} from "@/utils/reportModules";
import { useIsFocused, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  lazy,
  Suspense,
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const IncomeReportPage = lazy(loadIncomeReport);
const ExpenseReportPage = lazy(loadExpenseReport);
const ProductReportPage = lazy(loadProductReport);
const SubscriptionReportPage = lazy(loadSubscriptionReport);

function preloadReport(index: number) {
  const type = REPORT_TABS[index]?.value;
  const load =
    type === "income"
      ? loadIncomeReport
      : type === "expense"
        ? loadExpenseReport
        : type === "product"
          ? loadProductReport
          : type === "subscription"
            ? loadSubscriptionReport
            : null;
  // Optional preparation must not block navigation; lazy loading can retry.
  if (load) void load().catch(() => {});
}

function getReportIndex(value: string | string[] | undefined): number {
  const name = Array.isArray(value) ? value[0] : value;
  const index = REPORT_TABS.findIndex((tab) => tab.value === name);
  return index < 0 ? 0 : index;
}

export default function ReportsScreen() {
  const router = useRouter();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const params = useLocalSearchParams<{ tab?: string | string[] }>();
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const { top, left, right } = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const initialIndex = getReportIndex(params.tab);
  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  const [width, setWidth] = useState(0);
  const [prepared, setPrepared] = useState(false);
  const [mountedPages, setMountedPages] = useState<number[]>([initialIndex]);

  const progress = useSharedValue(initialIndex);
  const pagerRef = useRef<ScrollView>(null);
  const selectedRef = useRef(initialIndex);
  const pendingTabRef = useRef<number | null>(null);

  const entryWidth = width || Math.max(1, windowWidth - left - right);

  // Load the initial module during the native transition, rather than after it.
  useEffect(() => {
    preloadReport(initialIndex);
  }, [initialIndex]);

  useLayoutEffect(() => {
    if (prepared) return;

    let active = true;
    let closing = false;
    let requested = false;
    let frame: number | null = null;
    let fallback: ReturnType<typeof setTimeout> | null = null;

    const clearPending = () => {
      if (fallback !== null) {
        clearTimeout(fallback);
        fallback = null;
      }
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    };

    const reveal = () => {
      if (
        !active ||
        closing ||
        requested ||
        frame !== null ||
        !navigation.isFocused()
      ) {
        return;
      }

      clearPending();

      frame = requestAnimationFrame(() => {
        frame = null;
        if (!active || closing || !navigation.isFocused()) return;

        requested = true;
        setPrepared(true);
      });
    };

    const pause = () => {
      closing = true;
      clearPending();
    };

    const resume = () => {
      if (!active || requested || !navigation.isFocused()) return;

      closing = false;
      clearPending();

      if (reduceMotion) reveal();
      else
        fallback = setTimeout(() => {
          reveal();
        }, 800);
    };

    const unsubscribeStart = navigation.addListener(
      "transitionStart",
      ({ data }) => {
        if (data.closing) pause();
      },
    );
    const unsubscribeEnd = navigation.addListener(
      "transitionEnd",
      ({ data }) => {
        if (!data.closing) {
          reveal();
        }
      },
    );
    const unsubscribeBlur = navigation.addListener("blur", pause);
    const unsubscribeRemove = navigation.addListener("beforeRemove", pause);
    const unsubscribeFocus = navigation.addListener("focus", resume);
    const unsubscribeGesture = navigation.addListener("gestureCancel", () => {
      resume();
      reveal();
    });

    resume();

    return () => {
      active = false;
      clearPending();
      unsubscribeStart();
      unsubscribeEnd();
      unsubscribeBlur();
      unsubscribeRemove();
      unsubscribeFocus();
      unsubscribeGesture();
    };
  }, [prepared, navigation, reduceMotion]);

  // Prepare a page once, after it becomes selected; retain it on later swipes.
  useEffect(() => {
    if (!prepared || !isFocused || mountedPages.includes(selectedIndex)) return;

    const frame = requestAnimationFrame(() => {
      startTransition(() => {
        setMountedPages((current) =>
          current.includes(selectedIndex)
            ? current
            : [...current, selectedIndex],
        );
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [prepared, isFocused, selectedIndex, mountedPages]);

  useLayoutEffect(() => {
    if (!prepared || width <= 0) return;

    pendingTabRef.current = null;
    progress.value = selectedRef.current;
    pagerRef.current?.scrollTo({
      x: selectedRef.current * width,
      y: 0,
      animated: false,
    });
  }, [width, prepared, progress]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      if (width <= 0) return;

      progress.value = Math.max(
        0,
        Math.min(REPORT_TABS.length - 1, event.contentOffset.x / width),
      );
    },
  });

  const finishScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;

    const x = event.nativeEvent.contentOffset.x;
    const index = Math.max(
      0,
      Math.min(REPORT_TABS.length - 1, Math.round(x / width)),
    );

    if (Math.abs(x - index * width) > 1) return;
    if (pendingTabRef.current !== null && pendingTabRef.current !== index) {
      return;
    }

    pendingTabRef.current = null;
    selectedRef.current = index;
    setSelectedIndex(index);
  };

  const selectTab = (index: number) => {
    if (!prepared || width <= 0) return;

    preloadReport(index);

    pendingTabRef.current = reduceMotion ? null : index;

    if (reduceMotion) {
      selectedRef.current = index;
      setSelectedIndex(index);
      progress.value = index;
    }

    pagerRef.current?.scrollTo({
      x: index * width,
      y: 0,
      animated: !reduceMotion,
    });
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };

  return (
    <View
      className="flex-1 bg-white"
      style={{ paddingTop: top, paddingLeft: left, paddingRight: right }}
    >
      {isFocused && <StatusBar style="dark" />}

      <IncomePageHeader title="Report" titleSize="base" onBack={goBack} />

      <ReportTabs
        selectedIndex={selectedIndex}
        progress={progress}
        onSelect={selectTab}
        viewportWidth={entryWidth}
        disabled={!prepared}
      />

      <View
        className="flex-1"
        onLayout={(event) => {
          const nextWidth = event.nativeEvent.layout.width;
          if (nextWidth <= 0) return;

          setWidth((current) =>
            Math.abs(current - nextWidth) < 0.5 ? current : nextWidth,
          );
        }}
      >
        {width > 0 ? (
          <View className="flex-1">
            <Animated.ScrollView
              ref={pagerRef}
              horizontal
              scrollEnabled={prepared}
              pagingEnabled
              nestedScrollEnabled
              directionalLockEnabled
              bounces={false}
              overScrollMode="never"
              removeClippedSubviews={false}
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: selectedRef.current * width, y: 0 }}
              contentContainerStyle={{ height: "100%" }}
              style={{ flex: 1 }}
              scrollEventThrottle={16}
              onScroll={scrollHandler}
              onScrollBeginDrag={() => {
                pendingTabRef.current = null;
              }}
              onScrollEndDrag={(event) => {
                const velocity = event.nativeEvent.velocity;
                if (velocity && Math.abs(velocity.x) < 0.01) {
                  finishScroll(event);
                }
              }}
              onMomentumScrollEnd={finishScroll}
            >
              {REPORT_TABS.map((tab, index) => {
                const active = selectedIndex === index;

                return (
                  <View
                    key={tab.value}
                    style={{ width, height: "100%" }}
                    pointerEvents={active ? "auto" : "none"}
                    accessibilityElementsHidden={!active}
                    importantForAccessibility={
                      active ? "auto" : "no-hide-descendants"
                    }
                  >
                    {!prepared || !mountedPages.includes(index) ? (
                      <ReportSkeleton active={active && isFocused} />
                    ) : tab.value === "income" ? (
                      <Suspense
                        fallback={
                          <ReportSkeleton active={active && isFocused} />
                        }
                      >
                        <IncomeReportPage active={active && isFocused} />
                      </Suspense>
                    ) : tab.value === "expense" ? (
                      <Suspense
                        fallback={
                          <ReportSkeleton active={active && isFocused} />
                        }
                      >
                        <ExpenseReportPage active={active && isFocused} />
                      </Suspense>
                    ) : tab.value === "product" ? (
                      <Suspense
                        fallback={
                          <ReportSkeleton active={active && isFocused} />
                        }
                      >
                        <ProductReportPage active={active && isFocused} />
                      </Suspense>
                    ) : (
                      <Suspense
                        fallback={
                          <ReportSkeleton active={active && isFocused} />
                        }
                      >
                        <SubscriptionReportPage active={active && isFocused} />
                      </Suspense>
                    )}
                  </View>
                );
              })}
            </Animated.ScrollView>
          </View>
        ) : (
          <ReportSkeleton active={isFocused} />
        )}
      </View>

      <HomeBottomNavigation
        onHome={() => router.dismissTo("/(tabs)/home")}
        onAddExpense={() =>
          router.push({
            pathname: "/add-transaction",
            params: { initialType: "expense" },
          })
        }
      />
    </View>
  );
}
