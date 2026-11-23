import ReportExport from "./ReportExport";
// Keeps report pages mounted and clipped; prepares destinations before swipe settle.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ExpenseReportPage from "@/components/Reports/ExpenseReportPage";
import ProductReportPage from "@/components/Reports/ProductReportPage";
import SubscriptionReportPage from "@/components/Reports/SubscriptionReportPage";
import ReportSkeleton from "@/components/Reports/ReportSkeleton";
import ReportTabs, { REPORT_TABS } from "@/components/Reports/ReportTabs";
import IncomeReportPage from "./IncomeReportPage";
import { useIsFocused, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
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
  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  // Every report shell uses the known safe viewport immediately;
  // the existing onLayout path still corrects real width/orientation changes.
  const [width, setWidth] = useState(() =>
    Math.max(1, windowWidth - left - right),
  );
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

  const preparePage = useCallback((index: number) => {
    if (
      index < 0 ||
      index >= REPORT_TABS.length ||
      mountedRef.current.has(index)
    )
      return;
    mountedRef.current.add(index);
    setMountedPages((current) => [...current, index]);
  }, []);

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
    if (width <= 0) return;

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

      <IncomePageHeader
        notifications
        title="Report"
        titleSize="base"
        onBack={goBack}
        rightAccessory={<ReportExport active={isFocused} />}
      />

      <ReportTabs
        selectedIndex={selectedIndex}
        progress={progress}
        onSelect={selectTab}
        viewportWidth={entryWidth}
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
              scrollEnabled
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
                      <IncomeReportPage active={active && presentationActive} />
                    ) : tab.value === "expense" ? (
                      <ExpenseReportPage
                        active={active && presentationActive}
                      />
                    ) : tab.value === "product" ? (
                      <ProductReportPage
                        active={active && presentationActive}
                      />
                    ) : (
                      <SubscriptionReportPage
                        active={active && presentationActive}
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
