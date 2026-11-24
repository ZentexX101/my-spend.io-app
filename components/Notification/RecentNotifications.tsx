// Compact website-parity inbox block; tapping marks read only and never opens a reminder editor.
import { Text, View, useWindowDimensions } from "react-native";
import { useCallback, useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BellIcon from "@/assets/icons/onboarding/solar_bell-linear.svg";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useInbox } from "@/hooks/useInbox";
import { inboxTime } from "@/api/apis/notificationService";
import ScalePressable from "@/components/ui/ScalePressable";
import useReadFetching from "@/hooks/useReadFetching";
import LoadingDots from "@/components/ui/LoadingDots";
export default function RecentNotifications() {
  const { expandRecent } = useLocalSearchParams<{ expandRecent?: string }>();
  const router = useRouter();
  const focused = useIsFocused();
  const [expanded, setExpanded] = useState(focused && expandRecent === "1");
  useEffect(() => {
    if (!focused) setExpanded(false);
  }, [focused]);
  useEffect(() => {
    if (focused && expandRecent === "1") {
      setExpanded(true);
      // Consume the entry intent; later manual collapse/data refresh must not reopen it.
      router.setParams({ expandRecent: undefined });
    }
  }, [focused, expandRecent, router]);
  const data = useInbox();
  const countFetching = useReadFetching([["inbox", "count"]]);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [contentHeight, setContentHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [listReady, setListReady] = useState(false);
  const revealList = useCallback(() => setListReady(true), []);
  const offset = useSharedValue(0);
  useEffect(() => {
    if (!expanded) {
      offset.value = 0;
      setListReady(false);
    }
  }, [expanded, offset]);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });
  const maxHeight = Math.min(
    280,
    Math.max(120, (height - insets.top - insets.bottom) * 0.45),
  );
  return (
    <View className="gap-2" accessibilityState={{ busy: data.refreshing }}>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel="Recent Notifications"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((previous) => !previous)}
        className="min-h-11 flex-row items-center justify-between gap-2"
      >
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-1">
          <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
            Recent Notifications{" "}
            {countFetching || data.unread === undefined
              ? ""
              : "(" + data.unread + " unread)"}
          </Text>
          {countFetching && (
            <LoadingDots label="Loading unread count" height={20} />
          )}
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color="#545454"
        />
      </ScalePressable>
      {expanded && (
        <>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Mark all recent notifications read"
            disabled={data.busy || !data.unread}
            onPress={() => {
              void data.mark();
            }}
            className="min-h-11 self-end justify-center"
          >
            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGreen">
              Mark all read
            </Text>
          </ScalePressable>
          <View
            pointerEvents={listReady ? "auto" : "none"}
            accessibilityElementsHidden={!listReady}
            importantForAccessibility={listReady ? "auto" : "no-hide-descendants"}
            style={{
              height: Math.min(contentHeight || 192, maxHeight),
              opacity: listReady ? 1 : 0,
            }}
          >
            <Animated.ScrollView
              accessibilityLabel="Recent notifications list"
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onScroll={onScroll}
              scrollEventThrottle={16}
              onLayout={(event) =>
                setViewportHeight(event.nativeEvent.layout.height)
              }
              onContentSizeChange={(_, nextHeight) =>
                setContentHeight(nextHeight)
              }
              contentContainerStyle={{ gap: 8, paddingRight: 8 }}
            >
              {data.loading || data.refreshing ? (
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel="Loading recent notifications"
                  className="gap-2"
                >
                  {[0, 1, 2].map((id) => (
                    <View key={id} className="h-16 rounded-lg bg-inputField" />
                  ))}
                </View>
              ) : null}
              {!!data.error && (
                <ScalePressable
                  onPress={data.retry}
                  className="min-h-11 justify-center"
                >
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    {data.messages.length
                      ? "Updates unavailable. Retry"
                      : "Unable to load notifications. Retry"}
                  </Text>
                </ScalePressable>
              )}
              {!(data.loading || data.refreshing) &&
                !data.error &&
                !data.messages.length && (
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    No recent notifications.
                  </Text>
                )}
              {(!(data.loading || data.refreshing) ? data.messages : []).map(
                (row) => (
                  <ScalePressable
                    key={row.notificationId}
                    accessibilityRole="button"
                    disabled={data.busy || row.isRead}
                    accessibilityLabel={
                      (row.isRead ? "Read: " : "Unread: ") +
                      (row.title || "Notification")
                    }
                    onPress={() => {
                      void data.mark(row);
                    }}
                    className={
                      "flex-row items-start gap-3 rounded-lg border p-3 " +
                      (row.isRead
                        ? "border-inputFieldBorder bg-white"
                        : "border-primaryGreen bg-inputField")
                    }
                  >
                    <View
                      className={`h-8 w-8 shrink-0 items-center justify-center rounded-full ${row.isRead ? "bg-subtleSurface" : "bg-lightPrimaryGreen"}`}
                    >
                      <BellIcon
                        width={18}
                        height={18}
                        color={row.isRead ? "#545454" : "#00A46B"}
                      />
                    </View>
                    <View className="min-w-0 flex-1 gap-1">
                      <View className="flex-row items-center gap-2">
                        {!row.isRead && (
                          <View className="h-2 w-2 rounded-full bg-primaryGreen" />
                        )}
                        <Text className="flex-1 font-PlusJakartaSans-SemiBold text-xs text-primaryBlack">
                          {row.title || "Notification"}
                        </Text>
                        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                          {inboxTime(row)}
                        </Text>
                      </View>
                      <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                        {row.message}
                      </Text>
                      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                        {row.channels
                          .map((c) => (c === "push" ? "Push" : "Notification"))
                          .join(" / ")}
                      </Text>
                    </View>
                  </ScalePressable>
                ),
              )}
            </Animated.ScrollView>
            <ScrollIndicator
              contentHeight={contentHeight}
              viewportHeight={viewportHeight}
              scrollOffset={0}
              animatedScrollOffset={offset}
              proportional
              measuredTrackHeight={Math.max(0, viewportHeight - 8)}
              onReady={revealList}
            />
          </View>
        </>
      )}
    </View>
  );
}
