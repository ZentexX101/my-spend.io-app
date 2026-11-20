// Subscription Log pagination is independent of full-collection Overview and ID detail reads.
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  getSubscription,
  getSubscriptions,
  type SubscriptionParams,
} from "@/api/apis/subscriptionService";
import { subscriptionRecord } from "@/api/apis/subscriptionService";
import { alarmSetup, getCategoryAlarms } from "@/api/apis/alarmService";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";
export function useSubscriptionLog(params: SubscriptionParams) {
  const { user, isLoading } = useAuth();
  return useInfiniteQuery({
    queryKey: ["subscriptions", user?.userId, "log", params],
    enabled: !!user && !isLoading,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getSubscriptions(
        user!.userId,
        { ...params, page: pageParam, limit: 20 },
        signal,
      ),
    getNextPageParam: (last, pages) =>
      pages.length * 20 < last.totalSubscriptions
        ? pages.length + 1
        : undefined,
  });
}
export function useSubscriptionDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["subscriptions", user?.userId, "detail", id],
    enabled: !!user && !!id && !isLoading,
    queryFn: ({ signal }) => getSubscription(id!, signal),
  });
}
// Details/Edit do not wait for every collection page to hydrate; alarm history shares the provider cache key.
export function useSavedSubscription(id?: string) {
  const { user, isLoading } = useAuth();
  const detail = useSubscriptionDetail(id);
  const categories = useCatalogOptions(
    "Subscription",
    SUBSCRIPTION_CATEGORY_OPTIONS,
  );
  const alarms = useQuery({
    queryKey: ["subscriptionAlarms", user?.userId],
    enabled: !!user && !isLoading,
    queryFn: ({ signal }) => getCategoryAlarms("subscription", signal),
  });
  return {
    entry: detail.data
      ? {
          ...subscriptionRecord(detail.data, categories),
          alert: alarmSetup(
            (alarms.data || []).filter(
              (row) => row.notificationOf === detail.data.subscriptionId,
            ),
          ),
        }
      : null,
    loading: !!id && (detail.isPending || alarms.isPending),
    error: detail.error || alarms.error,
    refetch: () => {
      void detail.refetch();
      void alarms.refetch();
    },
  };
}
