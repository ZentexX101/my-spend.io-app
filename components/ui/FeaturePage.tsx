import ReadLoadingRegion from "@/components/ui/ReadLoadingRegion";
// Shared lightweight feature shell: existing native route motion, insets and footer geometry.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ReactElement,
} from "react";
import { ScrollView, Text, View, type RefreshControlProps } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAwareScrollView,
  KeyboardStickyView,
} from "react-native-keyboard-controller";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import useScreenRefresh from "@/hooks/useScreenRefresh";
import type { QueryKey } from "@tanstack/react-query";

const KeyboardScroll = Animated.createAnimatedComponent(
  KeyboardAwareScrollView,
);
const NativeScroll = Animated.createAnimatedComponent(ScrollView);

export default function FeaturePage({
  title,
  children,
  action,
  scroll = true,
  refreshScopes = [],
  refreshEnabled = true,
  refreshBody = false,
  notifications = false,
  layoutMode = "legacy",
  keyboardAware = true,
  scrollKey,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  scroll?: boolean;
  refreshScopes?: QueryKey[];
  refreshEnabled?: boolean;
  refreshBody?: boolean;
  notifications?: boolean;
  // Opt in per feature; legacy screens retain their existing footer/keyboard layout.
  layoutMode?: "legacy" | "adaptive";
  keyboardAware?: boolean;
  scrollKey?: string | number;
}) {
  const refresh = useScreenRefresh(refreshScopes, refreshEnabled);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
    }, []),
  );
  const navigate = (fn: () => void) => {
    if (!leaving.current) {
      leaving.current = true;
      fn();
    }
  };
  const [ready, setReady] = useState(false);
  // The translated footer covers part of the viewport while the keyboard is open.
  // Measure its full height (including padding/wrapped labels) for caret clearance.
  const [actionHeight, setActionHeight] = useState(0);
  const [navigationHeight, setNavigationHeight] = useState(72 + insets.bottom);
  const adaptive = layoutMode === "adaptive";
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <IncomePageHeader
        notifications={notifications}
        title={title}
        titleSize="base"
        onBack={() =>
          navigate(() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/home"),
          )
        }
      />
      <View
        className="flex-1"
        style={{ paddingBottom: adaptive ? 0 : 80 + insets.bottom }}
      >
        {refreshScopes.length > 0 && refresh.feedback}
        {scroll ? (
          <FeatureScroll
            key={scrollKey}
            refreshControl={refresh.control}
            keyboardAware={keyboardAware}
            bottomOffset={adaptive ? (action ? actionHeight : 0) + 12 : 100}
          >
            {refreshBody ? (
              <ReadLoadingRegion loading={refresh.fetching}>
                {children}
              </ReadLoadingRegion>
            ) : (
              children
            )}
          </FeatureScroll>
        ) : (
          children
        )}
        {!ready && (
          <View
            pointerEvents="none"
            className="absolute left-5 right-5 top-4 gap-3 bg-white"
            accessibilityRole="progressbar"
            accessibilityLabel={`Preparing ${title}`}
          >
            <View className="h-12 rounded-lg bg-inputField" />
            <View className="h-20 rounded-lg bg-inputField" />
          </View>
        )}
        {action && (
          <KeyboardStickyView
            offset={{
              closed: 0,
              opened: adaptive ? navigationHeight : 80 + insets.bottom,
            }}
          >
            <View
              className="bg-white p-4"
              onLayout={
                adaptive
                  ? (event) => setActionHeight(event.nativeEvent.layout.height)
                  : undefined
              }
            >
              {action}
            </View>
          </KeyboardStickyView>
        )}
      </View>
      <View
        onLayout={
          adaptive
            ? (event) => setNavigationHeight(event.nativeEvent.layout.height)
            : undefined
        }
      >
        <HomeBottomNavigation
          onHome={() => navigate(() => router.dismissTo("/(tabs)/home"))}
          onAddExpense={() => navigate(() => router.push("/add-transaction"))}
        />
      </View>
    </View>
  );
}
export function FeatureScroll({
  children,
  refreshControl,
  bottomOffset = 100,
  keyboardAware = true,
}: {
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  bottomOffset?: number;
  keyboardAware?: boolean;
}) {
  const offset = useSharedValue(0);
  const [height, setHeight] = useState(0);
  const [content, setContent] = useState(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });
  const Scroll = keyboardAware ? KeyboardScroll : NativeScroll;
  return (
    <View className="flex-1">
      <Scroll
        refreshControl={refreshControl}
        alwaysBounceVertical={refreshControl ? true : undefined}
        {...(keyboardAware ? { bottomOffset } : {})}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        onContentSizeChange={(_, value) => setContent(value)}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}
      >
        {children}
      </Scroll>
      <ScrollIndicator
        contentHeight={content}
        viewportHeight={height}
        scrollOffset={0}
        animatedScrollOffset={offset}
        measuredTrackHeight={height}
        trackStyle={{ top: 0, bottom: 0, right: 3 }}
      />
    </View>
  );
}
export function LocalNotice() {
  return (
    <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
      Local preview · changes last for this app session.
    </Text>
  );
}
