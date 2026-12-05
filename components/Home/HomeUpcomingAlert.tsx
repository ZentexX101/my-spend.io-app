import LoadingPulse from "@/components/ui/LoadingPulse";
// Home reads the nearest future configured reminder; default Email has no invented date.
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import ScalePressable from "@/components/ui/ScalePressable";
import HomeSectionHeader from "./HomeSectionHeader";
import HomeSectionRetry from "./HomeSectionRetry";
import { useLatestAlarm } from "@/hooks/useLatestAlarm";
import {
  NOTIFICATION_DETAIL_ROUTES,
  NOTIFICATION_GROUPS,
} from "@/utils/notification";
import { useRouter } from "expo-router";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

const ALERT_REVEAL = FadeIn.duration(180).reduceMotion(ReduceMotion.System);

export const HomeUpcomingAlert = () => {
  const query = useLatestAlarm();
  const nearest = query.data;
  const router = useRouter();
  // Cached null is a confirmed empty result for this account's query key.
  // Keep it hidden during refetch; an error must remain distinct from empty.
  if (nearest === null && (!query.isError || query.isFetching)) return null;
  return (
    <Animated.View entering={ALERT_REVEAL} className="gap-2">
      <HomeSectionHeader
        title="Upcoming Alert"
        seeAllAccessibilityLabel="See all reminders"
        onSeeAll={() => router.navigate("/notification")}
      />
      {query.isFetching || (query.data === undefined && !query.isError) ? (
        <LoadingPulse
          accessibilityLabel="Loading upcoming alert"
          className="h-20 rounded-lg bg-inputField"
        />
      ) : query.isError ? (
        <HomeSectionRetry
          label="Retry loading upcoming alert"
          onRetry={() => void query.refetch()}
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
    </Animated.View>
  );
};
