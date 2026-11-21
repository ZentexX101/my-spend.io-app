import ReadLoadingRegion from "@/components/ui/ReadLoadingRegion";
// Shared lightweight feature shell: existing native route motion, insets and footer geometry.
import { useCallback, useEffect, useRef, useState, type ReactNode, type ReactElement } from "react";
import { Text, View, type RefreshControlProps } from "react-native";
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

export default function FeaturePage({
  title,
  children,
  action,
  scroll = true,
  refreshScopes = [],
  refreshEnabled = true,
  refreshBody = false,
  notifications = false,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  scroll?: boolean;
  refreshScopes?: QueryKey[];
  refreshEnabled?: boolean;
  refreshBody?: boolean;
  notifications?: boolean;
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
      <IncomePageHeader notifications={notifications}
        title={title}
        titleSize="base"
        onBack={() =>
          navigate(() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/home"),
          )
        }
      />
      <View className="flex-1" style={{ paddingBottom: 80 + insets.bottom }}>
        {refreshScopes.length > 0 && refresh.feedback}
        {scroll ? (
          <FeatureScroll refreshControl={refresh.control}>
            {refreshBody ? (
              <ReadLoadingRegion loading={refresh.fetching}>
                {children}
              </ReadLoadingRegion>
            ) : children}
          </FeatureScroll>
        ) : children}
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
            offset={{ closed: 0, opened: 80 + insets.bottom }}
          >
            <View className="bg-white p-4">{action}</View>
          </KeyboardStickyView>
        )}
      </View>
      <HomeBottomNavigation
        onHome={() => navigate(() => router.dismissTo("/(tabs)/home"))}
        onAddExpense={() => navigate(() => router.push("/add-transaction"))}
      />
    </View>
  );
}
export function FeatureScroll({ children, refreshControl }: { children: ReactNode; refreshControl?: ReactElement<RefreshControlProps> }) {
  const offset = useSharedValue(0);
  const [height, setHeight] = useState(0);
  const [content, setContent] = useState(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });
  return (
    <View className="flex-1">
      <KeyboardScroll
        refreshControl={refreshControl}
        alwaysBounceVertical={refreshControl ? true : undefined}
        bottomOffset={100}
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
      </KeyboardScroll>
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
