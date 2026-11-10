// Coordinates transaction form swipes without repositioning on keyboard resize.
import type { TransactionType } from "@/types/Transaction";
import { TRANSACTION_TYPES } from "@/utils/constants/transaction";
import type { ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "expo-router";
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  ReduceMotion,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PAGE_COUNT = TRANSACTION_TYPES.length;
const CONTENT_ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

interface TransactionFormPagerProps {
  selectedType: TransactionType;
  enabled: boolean;
  pageProgress: SharedValue<number>;
  onSelectType: (type: TransactionType) => void;
  renderPage: (type: TransactionType, isActive: boolean) => ReactNode;
}

interface SettledPage {
  index: number;
  width: number;
}

// UI preparation placeholder, not an API-loading state.
function FormSkeleton({ type }: { type: TransactionType }) {
  const { bottom } = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.55);
  const fields = type === "income" ? 4 : type === "expense" ? 5 : 6;

  useEffect(() => {
    opacity.value = reduceMotion
      ? 1
      : withRepeat(
          withTiming(1, {
            duration: 800,
            easing: Easing.inOut(Easing.quad),
          }),
          -1,
          true,
        );

    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Preparing ${type} form`}
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      className="flex-1"
      style={pulseStyle}
    >
      <View className="flex-1 overflow-hidden px-5">
        <View className="mb-4 h-5 w-32 rounded bg-inputFieldBorder" />

        {Array.from({ length: fields }, (_, index) => (
          <View
            key={index}
            className="mb-3 h-16 rounded border border-inputFieldBorder bg-inputField p-3"
          >
            <View className="h-2 w-16 rounded bg-inputFieldBorder" />
            <View className="mt-3 h-3 w-28 rounded bg-inputFieldBorder" />
          </View>
        ))}
      </View>

      <View
        className="px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 24) }}
      >
        <View className="h-14 rounded-xl bg-inputFieldBorder" />
      </View>
    </Animated.View>
  );
}

export default function TransactionFormPager({
  selectedType,
  enabled,
  pageProgress,
  onSelectType,
  renderPage,
}: TransactionFormPagerProps) {
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const { width: windowWidth } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const pagerRef = useRef<ScrollView>(null);
  const settledPage = useRef<SettledPage | null>(null);
  const pendingTab = useRef<number | null>(null);

  const selectedIndex = TRANSACTION_TYPES.findIndex(
    (type) => type.value === selectedType,
  );
  const selectedIndexRef = useRef(selectedIndex);

  const [width, setWidth] = useState(() => Math.max(1, windowWidth - 4));
  const [contentReady, setContentReady] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() =>
    Keyboard.isVisible(),
  );
  const [mountedPages, setMountedPages] = useState<number[]>([]);

  useLayoutEffect(() => {
    selectedIndexRef.current = selectedIndex;
    if (!contentReady) return;

    const previous = settledPage.current;
    const widthChanged = previous?.width !== width;

    // A completed native swipe already positioned this page.
    if (!widthChanged && previous?.index === selectedIndex) return;

    const animated = previous !== null && !widthChanged && !reduceMotion;
    pendingTab.current = animated ? selectedIndex : null;

    if (!animated) {
      settledPage.current = { index: selectedIndex, width };
      pageProgress.value = selectedIndex;
    }

    pagerRef.current?.scrollTo({
      x: selectedIndex * width,
      y: 0,
      animated,
    });
  }, [selectedIndex, width, contentReady, reduceMotion, pageProgress]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardVisible(true);
    });

    const hide = Keyboard.addListener("keyboardDidHide", () => {
      // Android Back can hide the keyboard without blurring its input.
      if (Platform.OS === "android") Keyboard.dismiss();
      setKeyboardVisible(false);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Preserve the existing deferred preparation during modal entry.
  useEffect(() => {
    let active = true;
    let requested = false;
    let frame: number | null = null;

    const prepare = () => {
      if (!active || requested) return;
      requested = true;
      clearTimeout(fallback);

      frame = requestAnimationFrame(() => {
        if (!active) return;

        const index = selectedIndexRef.current;
        startTransition(() => {
          setMountedPages((current) =>
            current.includes(index) ? current : [...current, index],
          );
        });
      });
    };

    const fallback = setTimeout(prepare, 800);
    const unsubscribe = navigation.addListener("transitionEnd", ({ data }) => {
      if (!data.closing) prepare();
    });

    if (reduceMotion) prepare();

    return () => {
      active = false;
      clearTimeout(fallback);
      if (frame !== null) cancelAnimationFrame(frame);
      unsubscribe();
    };
  }, [navigation, reduceMotion]);

  useEffect(() => {
    if (mountedPages.length === 0) return;

    const neighbours = [
      selectedIndex - 1,
      selectedIndex,
      selectedIndex + 1,
    ].filter((index) => index >= 0 && index < PAGE_COUNT);

    if (neighbours.every((index) => mountedPages.includes(index))) return;

    const frame = requestAnimationFrame(() => {
      startTransition(() => {
        setMountedPages((current) => [...new Set([...current, ...neighbours])]);
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [selectedIndex, mountedPages]);

  // Visual progress stays independent of React's selected-tab updates.
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      pageProgress.value = Math.max(
        0,
        Math.min(PAGE_COUNT - 1, event.contentOffset.x / width),
      );
    },
  });

  const finishSwipe = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.max(0, Math.min(PAGE_COUNT - 1, Math.round(x / width)));

    // Native scrolling may emit an intermediate completion callback.
    // Do not activate a form while the viewport is still between pages.
    if (Math.abs(x - index * width) > 0.5) return;

    if (pendingTab.current !== null && pendingTab.current !== index) return;

    if (!enabled && index !== selectedIndexRef.current) {
      pendingTab.current = null;
      pagerRef.current?.scrollTo({
        x: selectedIndexRef.current * width,
        y: 0,
        animated: false,
      });
      return;
    }

    pendingTab.current = null;
    settledPage.current = { index, width };

    if (index !== selectedIndexRef.current) {
      selectedIndexRef.current = index;
      onSelectType(TRANSACTION_TYPES[index].value);
    }
  };

  return (
    <View
      className="flex-1"
      onLayout={(event) => {
        const nextWidth = event.nativeEvent.layout.width;
        if (nextWidth <= 0) return;

        // Height changes must not issue horizontal scroll commands.
        setWidth((current) =>
          Math.abs(current - nextWidth) < 0.5 ? current : nextWidth,
        );
      }}
    >
      <Animated.ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        directionalLockEnabled
        bounces={false}
        overScrollMode="never"
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        scrollEnabled={enabled && !keyboardVisible}
        style={{ flex: 1, opacity: contentReady ? 1 : 0 }}
        contentContainerStyle={{ height: "100%" }}
        onContentSizeChange={() => {
          setContentReady((current) => (current ? current : true));
        }}
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        onScrollBeginDrag={() => {
          pendingTab.current = null;
          Keyboard.dismiss();
        }}
        onScrollEndDrag={(event) => {
          const velocity = event.nativeEvent.velocity;
          if (velocity && Math.abs(velocity.x) < 0.01) {
            finishSwipe(event);
          }
        }}
        onMomentumScrollEnd={finishSwipe}
      >
        {TRANSACTION_TYPES.map((type, index) => {
          const isActive = type.value === selectedType;

          return (
            <View
              key={type.value}
              style={{ width, height: "100%" }}
              pointerEvents={isActive ? "auto" : "none"}
              accessibilityElementsHidden={!isActive}
              importantForAccessibility={
                isActive ? "auto" : "no-hide-descendants"
              }
            >
              {mountedPages.includes(index) ? (
                <Animated.View className="flex-1" entering={CONTENT_ENTER}>
                  {renderPage(type.value, isActive)}
                </Animated.View>
              ) : (
                <FormSkeleton type={type.value} />
              )}
            </View>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}
