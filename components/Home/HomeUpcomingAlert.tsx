// Home reads the nearest future configured reminder; default Email has no invented date.
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ScalePressable from "@/components/ui/ScalePressable";
import { useNotificationPreview } from "@/hooks/useNotificationPreview";
import {
  getNextNotification,
  NOTIFICATION_DETAIL_ROUTES,
  NOTIFICATION_GROUPS,
} from "@/utils/notification";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Text, View } from "react-native";

export const HomeUpcomingAlert = () => {
  const { entries } = useNotificationPreview();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setInterval> | undefined;
      const stop = () => {
        if (timer !== undefined) {
          clearInterval(timer);
          timer = undefined;
        }
      };
      const start = () => {
        stop();
        setNow(Date.now());
        timer = setInterval(() => setNow(Date.now()), 30_000);
      };
      if (AppState.currentState === "active") start();
      const listener = AppState.addEventListener("change", (state) =>
        state === "active" ? start() : stop(),
      );
      return () => {
        stop();
        listener.remove();
      };
    }, []),
  );
  const nearest = getNextNotification(entries, now);
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          Upcoming Alert
        </Text>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="See all reminders"
          className="min-h-11 min-w-11 items-end justify-center web:cursor-pointer"
          onPress={() => router.navigate("/notification")}
        >
          <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray underline">
            See all
          </Text>
        </ScalePressable>
      </View>
      {nearest ? (
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${nearest.title} details`}
          onPress={() =>
            router.push({
              pathname: NOTIFICATION_DETAIL_ROUTES[nearest.source],
              params: { id: nearest.parentId },
            })
          }
        >
          <UpcomingAlertSection
            title=""
            alertType={nearest.source}
            categoryLabel={
              NOTIFICATION_GROUPS.find((group) => group.key === nearest.source)!
                .label
            }
            emptyMessage="No upcoming reminders."
            alerts={[
              {
                id: nearest.id,
                title: nearest.title,
                subtitle: nearest.message,
                scheduledAt: nearest.scheduledAt!,
              },
            ]}
          />
        </ScalePressable>
      ) : (
        <TransactionEmptyState message="You don't have any upcoming reminders." />
      )}
    </View>
  );
};
