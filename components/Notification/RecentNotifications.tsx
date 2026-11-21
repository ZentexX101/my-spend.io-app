// Compact website-parity inbox block; tapping marks read only and never opens a reminder editor.
import { Text, View } from "react-native";
import { useInbox } from "@/hooks/useInbox";
import { inboxTime } from "@/api/apis/notificationService";
import ScalePressable from "@/components/ui/ScalePressable";
import useReadFetching from "@/hooks/useReadFetching";
import LoadingDots from "@/components/ui/LoadingDots";
export default function RecentNotifications() {
  const data = useInbox();
  const countFetching = useReadFetching([["inbox", "count"]]);
  return (
    <View className="gap-2" accessibilityState={{ busy: data.refreshing }}>
      <View className="flex-row items-center justify-between">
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
        <ScalePressable
          disabled={data.busy || !data.unread}
          onPress={() => {
            void data.mark();
          }}
          className="min-h-11 justify-center"
        >
          <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGreen">
            Mark all read
          </Text>
        </ScalePressable>
      </View>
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
      {!(data.loading || data.refreshing) && !data.error && !data.messages.length && (
        <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
          No recent notifications.
        </Text>
      )}
      {(!(data.loading || data.refreshing) ? data.messages : []).map((row) => (
        <ScalePressable
          key={row.notificationId}
          disabled={data.busy || row.isRead}
          accessibilityLabel={
            (row.isRead ? "Read: " : "Unread: ") + (row.title || "Notification")
          }
          onPress={() => {
            void data.mark(row);
          }}
          className={
            "gap-1 rounded-lg border p-3 " +
            (row.isRead
              ? "border-inputFieldBorder bg-white"
              : "border-primaryGreen bg-inputField")
          }
        >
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
        </ScalePressable>
      ))}
    </View>
  );
}
