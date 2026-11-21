// Website-style inbox preview only. Existing inbox hooks own all reads and confirmed writes.
import BellIcon from "@/assets/icons/onboarding/solar_bell-linear.svg";
import { inboxTime, type InboxMessage } from "@/api/apis/notificationService";
import type { useInbox } from "@/hooks/useInbox";
import ScalePressable from "@/components/ui/ScalePressable";
import LoadingPulse from "@/components/ui/LoadingPulse";
import LoadingDots from "@/components/ui/LoadingDots";
import { useRef } from "react";
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import type { notificationPanelFrame } from "@/utils/notificationPanel";

export default function NotificationPanel({
  data,
  frame,
  onClose,
  onMessage,
  onViewAll,
}: {
  data: ReturnType<typeof useInbox>;
  frame: ReturnType<typeof notificationPanelFrame>;
  onClose: () => void;
  onMessage: (row: InboxMessage) => void;
  onViewAll: () => void;
}) {
  const heading = useRef<Text>(null);
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={() => {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }}
    >
      <View
        className="flex-1"
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close notifications"
          onPress={onClose}
          className="absolute inset-0"
        />
        <View
          style={[
            {
              position: "absolute",
              ...frame,
              shadowColor: "#212121",
              shadowOpacity: 0.14,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            },
          ]}
          className="rounded-2xl border border-lightPrimaryGreen bg-white"
        >
          <View className="gap-1 border-b border-inputFieldBorder px-4 py-2">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text
                ref={heading}
                accessible
                accessibilityRole="header"
                className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
              >
                Notifications
              </Text>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Close notifications"
                onPress={onClose}
                className="min-h-11 min-w-11 items-center justify-center"
              >
                {({ pressed }) => (
                  <Text
                    className={`font-PlusJakartaSans-Regular text-xs ${pressed ? "text-primaryGreen" : "text-primaryGray"}`}
                  >
                    Close
                  </Text>
                )}
              </ScalePressable>
            </View>
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              {!!data.unread && (
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  {data.unread} unread
                </Text>
              )}
              {!!data.unread && (
                <ScalePressable
                  accessibilityRole="button"
                  disabled={data.busy}
                  accessibilityState={{ disabled: data.busy, busy: data.busy }}
                  onPress={() => void data.mark()}
                  className={`min-h-11 justify-center ${data.busy ? "opacity-50" : ""}`}
                >
                  <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
                    {data.busy ? "Marking read..." : "Mark all read"}
                  </Text>
                </ScalePressable>
              )}
              {!data.loading && data.refreshing && (
                <LoadingDots label="Refreshing notifications" height={16} />
              )}
            </View>
          </View>
          <ScrollView
            style={{ flexShrink: 1, minHeight: 0 }}
            contentContainerStyle={{ padding: 8, gap: 4 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {data.loading && (
              <LoadingPulse
                accessibilityLabel="Loading notifications"
                className="gap-3 p-3"
              >
                {[0, 1, 2].map((id) => (
                  <View key={id} className="h-16 rounded-xl bg-inputField" />
                ))}
              </LoadingPulse>
            )}
            {!!data.error && (
              <ScalePressable
                accessibilityRole="button"
                onPress={data.retry}
                className="min-h-11 justify-center rounded-xl bg-subtleSurface px-3 py-2"
              >
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  {data.messages.length
                    ? "Updates unavailable. Tap to retry."
                    : "Unable to load notifications. Tap to retry."}
                </Text>
              </ScalePressable>
            )}
            {!data.loading && !data.error && !data.messages.length && (
              <Text className="p-4 font-PlusJakartaSans-Regular text-sm text-primaryGray">
                No notifications yet.
              </Text>
            )}
            {data.messages.map((row) => (
              <ScalePressable
                key={row.notificationId}
                accessibilityRole="button"
                disabled={data.busy}
                accessibilityLabel={`${row.isRead ? "Read" : "Unread"}: ${row.title || "Notification"}. Open notifications`}
                onPress={() => onMessage(row)}
                className="min-h-11 flex-row items-start gap-3 rounded-xl px-3 py-3"
              >
                <View
                  className={`h-8 w-8 items-center justify-center rounded-full ${row.isRead ? "bg-subtleSurface" : "bg-lightPrimaryGreen"}`}
                >
                  <BellIcon
                    width={18}
                    height={18}
                    color={row.isRead ? "#545454" : "#00A46B"}
                  />
                </View>
                <View className="flex-1 gap-1">
                  <View className="flex-row items-center gap-2">
                    <Text
                      className={`flex-1 font-PlusJakartaSans-SemiBold text-sm ${row.isRead ? "text-primaryGray" : "text-primaryBlack"}`}
                    >
                      {row.title || "Notification"}
                    </Text>
                    {!row.isRead && (
                      <View className="h-2 w-2 rounded-full bg-primaryGreen" />
                    )}
                  </View>
                  <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                    {row.message}
                  </Text>
                  <Text className="font-PlusJakartaSans-Regular text-[11px] text-primaryGray">
                    {inboxTime(row)}
                  </Text>
                </View>
              </ScalePressable>
            ))}
          </ScrollView>
          <View className="border-t border-inputFieldBorder px-4 py-1">
            <ScalePressable
              accessibilityRole="button"
              onPress={onViewAll}
              className="min-h-11 items-center justify-center py-2"
            >
              <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryGreen">
                View all notifications
              </Text>
            </ScalePressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
