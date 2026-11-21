import LoadingPulse from "@/components/ui/LoadingPulse";
// Home reads the nearest future configured reminder; default Email has no invented date.
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ScalePressable from "@/components/ui/ScalePressable";
import { useLatestAlarm } from "@/hooks/useLatestAlarm";
import {
  NOTIFICATION_DETAIL_ROUTES,
  NOTIFICATION_GROUPS,
} from "@/utils/notification";
import { useRouter } from "expo-router";
import { Text, View } from "react-native";

export const HomeUpcomingAlert = () => {
  const query = useLatestAlarm();
  const nearest = query.data;
  const router = useRouter();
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
      {query.isError && (
        <ScalePressable
          accessibilityRole="button"
          onPress={() => void query.refetch()}
          className="min-h-11 justify-center"
        >
          <Text className="text-xs text-validationError">
            Could not refresh upcoming alert. Tap to retry.
          </Text>
        </ScalePressable>
      )}
      {query.data === undefined && !query.isError ? (
        <LoadingPulse
          accessibilityLabel="Loading upcoming alert"
          className="h-20 rounded-lg bg-inputField"
        />
      ) : nearest ? (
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
      ) : query.data === null ? (
        <TransactionEmptyState message="You don't have any upcoming reminders." />
      ) : null}
    </View>
  );
};
