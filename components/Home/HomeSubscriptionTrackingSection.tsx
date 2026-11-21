import useReadFetching from "@/hooks/useReadFetching";
// Home uses upcoming renewal dates, separate from actual saved alarms in HomeUpcomingAlert.
import { getUpcomingSubscriptions } from "@/utils/subscription";
import { HomeSubscriptionTracking } from "./HomeSubscriptionTracking";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import { formatDateOnly, toDateOnly } from "@/utils/date";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
export default function HomeSubscriptionTrackingSection() {
  const { entries, dataLoading, dataError, refetchData } =
    useSubscriptionPreview();
  const fetching = useReadFetching([["subscriptions", "collection"]]);
  const router = useRouter();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );
  const subscriptions = getUpcomingSubscriptions(entries, today).map((e) => ({
    id: e.id,
    name: e.serviceName,
    nextPaymentDate: formatDateOnly(e.nextBillingDate),
    category: e.category,
    iconBackground: "transparent",
  }));
  return (
    <HomeSubscriptionTracking
      subscriptions={subscriptions}
      loading={dataLoading || fetching}
      error={dataError}
      retry={refetchData}
      onSeeAll={() => router.push("/subscription")}
      onSubscriptionPress={(e) =>
        router.push({ pathname: "/subscription-details", params: { id: e.id } })
      }
    />
  );
}
