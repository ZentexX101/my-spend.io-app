// Keeps report pages mounted and clipped; prepares destinations before swipe settle.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ExpenseReportPage from "@/components/Reports/ExpenseReportPage";
import ProductReportPage from "@/components/Reports/ProductReportPage";
import SubscriptionReportPage from "@/components/Reports/SubscriptionReportPage";
import ReportSkeleton from "@/components/Reports/ReportSkeleton";
import ReportTabs, { REPORT_TABS } from "@/components/Reports/ReportTabs";
import { loadIncomeReportModule as loadIncomeReport } from "@/utils/reportModules";
import {
  endExpenseReportEntry,
  getExpenseReportEntryId,
  markExpenseReportEntry,
  noteExpenseReportModuleEvaluated,
} from "@/utils/expenseReportEntryTiming";
import { useIsFocused, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  lazy,
  Suspense,
  useCallback,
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
  runOnJS,
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const IncomeReportPage = lazy(loadIncomeReport);
noteExpenseReportModuleEvaluated("ReportsScreen");

function preloadReport(index: number) {
  // Income retains its accepted lazy path; the other local pages import directly
  // and already supply their own layout skeletons.
  if (REPORT_TABS[index]?.value === "income")
    void loadIncomeReport().catch(() => {});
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
  const closingRef = useRef(false);
  const reduceMotion = useReducedMotion();
  const { top, left, right } = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const initialIndex = getReportIndex(params.tab);
  const expenseEntryId = useRef(
    initialIndex === 1 ? getExpenseReportEntryId() : null,
  ).current;
  useLayoutEffect(() => {
    if (expenseEntryId === null) return;
    markExpenseReportEntry(expenseEntryId, "Reports first layout-effect commit");
    const start = navigation.addListener("transitionStart", ({ data }) => {
      if (!data.closing)
        markExpenseReportEntry(expenseEntryId, "native opening transition start (JS event)");
    });
    const end = navigation.addListener("transitionEnd", ({ data }) => {
      if (!data.closing)
        markExpenseReportEntry(expenseEntryId, "native opening transition end (JS event)");
    });
    return () => {
      start();
      end();
      endExpenseReportEntry(expenseEntryId);
    };
  }, [expenseEntryId, navigation]);
  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  // Expense can render its shell using the known safe viewport immediately;
  // the existing onLayout path still corrects real width/orientation changes.
  const [width, setWidth] = useState(() =>
    REPORT_TABS[initialIndex]?.value === "expense"
      ? Math.max(1, windowWidth - left - right)
      : 0,
  );
  const [prepared, setPrepared] = useState(false);
  const [mountedPages, setMountedPages] = useState<number[]>([initialIndex]);
  const mountedRef = useRef(new Set([initialIndex]));

  const progress = useSharedValue(initialIndex);
  const nearestPage = useSharedValue(initialIndex);
  const pagerRef = useRef<ScrollView>(null);
  const selectedRef = useRef(initialIndex);
  // Keep the latest label destination until a new drag takes ownership. Clearing
  // it at the first completion would let a late older completion select a page.
  const requestedTabRef = useRef<number | null>(null);

  const entryWidth = width || Math.max(1, windowWidth - left - right);
  // Native contentOffset is an initial position, not a second page controller.
  // A selection/prewarm render must not send the old settled offset to Android.
  const initialOffset = useRef({ x: initialIndex * entryWidth, y: 0 }).current;
  // A popped native screen is still visible while sliding away. Keep its last
  // presentation active so blur cannot suddenly finish charts/hide the tooltip
  // or brighten the skeleton before the closing slide has removed the screen.
  const presentationActive = isFocused || closingRef.current;

  useEffect(() => {
    const remove = navigation.addListener("beforeRemove", () => {
      closingRef.current = true;
    });
    const focus = navigation.addListener("focus", () => {
      closingRef.current = false;
    });
    const cancel = navigation.addListener("gestureCancel", () => {
      closingRef.current = false;
    });
    return () => {
      remove();
      focus();
      cancel();
    };
  }, [navigation]);

  // Each initial report mounts during navigation under its retained skeleton.
  const incomeEntry = initialIndex === 0;
  const prepareEntry = useCallback(() => {
    if (!navigation.isFocused()) return;
    setPrepared(true);
  }, [navigation]);

  const preparePage = useCallback((index: number) => {
    if (
      index < 0 ||
      index >= REPORT_TABS.length ||
      mountedRef.current.has(index)
    )
      return;
    mountedRef.current.add(index);
    preloadReport(index);
    setMountedPages((current) => [...current, index]);
  }, []);

  // Load the initial module during the native transition, rather than after it.
  useEffect(() => {
    preloadReport(initialIndex);
  }, [initialIndex]);

  // Warm only adjacent pages when the current entry is usable. No frame chain
  // or low-priority transition blocks a requested page; visited pages stay mounted.
  useEffect(() => {
    // Expense now reveals its shell before its charts. Do not automatically
    // mount heavy neighbors while it is selected; explicit taps/swipes still prepare them.
    if (
      !prepared ||
      !isFocused ||
      REPORT_TABS[selectedIndex]?.value === "expense"
    ) return;
    const next = [selectedIndex + 1, selectedIndex - 1].find(
      (index) =>
        index >= 0 &&
        index < REPORT_TABS.length &&
        !mountedPages.includes(index),
    );
    if (next === undefined) return;
    const idle = requestIdleCallback(() => preparePage(next));
    return () => cancelIdleCallback(idle);
  }, [prepared, isFocused, selectedIndex, mountedPages, preparePage]);

  useLayoutEffect(() => {
    if (width <= 0) return;

    // Align on first measured width or a real resize, never on skeleton reveal.
    const index = requestedTabRef.current ?? selectedRef.current;
    progress.value = index;
    nearestPage.value = index;
    pagerRef.current?.scrollTo({
      x: index * width,
      y: 0,
      animated: false,
    });
  }, [width, progress, nearestPage]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      if (width <= 0) return;

      const position = Math.max(
        0,
        Math.min(REPORT_TABS.length - 1, event.contentOffset.x / width),
      );
      progress.value = position;
      const closest = Math.round(position);
      if (closest !== nearestPage.value) {
        nearestPage.value = closest;
        runOnJS(preparePage)(closest);
      }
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
    // Ignore a queued completion from an earlier position/label request.
    if (Math.abs(progress.value - index) > 0.1) return;
    if (requestedTabRef.current !== null && requestedTabRef.current !== index) {
      return;
    }

    preparePage(index);
    selectedRef.current = index;
    setSelectedIndex(index);
  };

  const selectTab = (index: number) => {
    if (!prepared || width <= 0) return;

    preparePage(index);

    requestedTabRef.current = index;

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

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/home");
    }

  };

  const goHome = () => {

    router.dismissTo("/(tabs)/home");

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
          markExpenseReportEntry(expenseEntryId, "Reports pager viewport laid out");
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
              contentOffset={initialOffset}
              contentContainerStyle={{ height: "100%" }}
              style={{ flex: 1, overflow: "hidden" }}
              scrollEventThrottle={16}
              onScroll={scrollHandler}
              onScrollBeginDrag={() => {
                requestedTabRef.current = null;
              }}
              onMomentumScrollEnd={finishScroll}
            >
              {REPORT_TABS.map((tab, index) => {
                const active = selectedIndex === index;

                return (
                  <View
                    key={tab.value}
                    style={{ width, height: "100%", overflow: "hidden" }}
                    pointerEvents={active ? "auto" : "none"}
                    accessibilityElementsHidden={!active}
                    importantForAccessibility={
                      active ? "auto" : "no-hide-descendants"
                    }
                  >
                    {!mountedPages.includes(index) ? (
                      <ReportSkeleton active={active && presentationActive} />
                    ) : tab.value === "income" ? (
                      <View className="flex-1">
                        <View
                          className="flex-1"
                          style={{ opacity: incomeEntry && !prepared ? 0 : 1 }}
                          pointerEvents={
                            incomeEntry && !prepared ? "none" : "auto"
                          }
                          accessibilityElementsHidden={incomeEntry && !prepared}
                          importantForAccessibility={
                            incomeEntry && !prepared
                              ? "no-hide-descendants"
                              : "auto"
                          }
                        >
                          <Suspense
                            fallback={
                              incomeEntry && !prepared ? null : (
                                <ReportSkeleton
                                  active={active && presentationActive}
                                />
                              )
                            }
                          >
                            <IncomeReportPage
                              active={active && presentationActive}
                              entryReady={!incomeEntry || prepared}
                              onReady={incomeEntry ? prepareEntry : undefined}
                            />
                          </Suspense>
                        </View>
                        {incomeEntry && !prepared && (
                          <View className="absolute inset-0 bg-white">
                            <ReportSkeleton
                              active={active && presentationActive}
                            />
                          </View>
                        )}
                      </View>
                    ) : tab.value === "expense" ? (
                      <ExpenseReportPage
                        active={active && presentationActive}
                        onReady={
                          index === initialIndex ? prepareEntry : undefined
                        }
                      />
                    ) : tab.value === "product" ? (
                      <ProductReportPage
                        active={active && presentationActive}
                        onReady={
                          index === initialIndex ? prepareEntry : undefined
                        }
                      />
                    ) : (
                      <SubscriptionReportPage
                        active={active && presentationActive}
                        onReady={
                          index === initialIndex ? prepareEntry : undefined
                        }
                      />
                    )}
                  </View>
                );
              })}
            </Animated.ScrollView>
          </View>
        ) : (
          <ReportSkeleton active={presentationActive} />
        )}
      </View>

      <HomeBottomNavigation
        onHome={goHome}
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
