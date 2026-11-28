import LoadingPulse from "@/components/ui/LoadingPulse";
// Home reads the nearest future configured reminder; default Email has no invented date.
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import ScalePressable from "@/components/ui/ScalePressable";
import HomeSectionHeader from "./HomeSectionHeader";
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
  if (query.data === null && !query.isError && !query.isFetching) return null;
  return (
    <View className="gap-2">
      <HomeSectionHeader
        title="Upcoming Alert"
        seeAllAccessibilityLabel="See all reminders"
        onSeeAll={() => router.navigate("/notification")}
      />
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
      {(query.isFetching || (query.data === undefined && !query.isError)) ? (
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
      ) : null}
    </View>
  );
};
