import { useSubscriptionLog } from "@/hooks/useSubscriptionData";
import {
  subscriptionRecord,
  type SubscriptionParams,
} from "@/api/apis/subscriptionService";
import type { IncomeLogFilters } from "@/types/Income";
import DataRegion from "@/components/ui/DataRegion";
import OverviewRangePicker from "@/components/ui/OverviewRangePicker";
import { getAlertRowTimestamp } from "@/utils/alert";
import { useCatalogOptions } from "@/providers/CatalogProvider";
// Composes shared overview/log UI with server Subscription data and saved alarms.
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import AlertChannelBadges from "@/components/Transactions/AlertChannelBadges";
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import { SUBSCRIPTION_CATEGORY_OPTIONS as DEFAULT_SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";
import { buildSubscriptionOverview } from "@/utils/subscription";
import { formatDateOnly, toDateOnly } from "@/utils/date";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
export default function SubscriptionScreen() {
  const SUBSCRIPTION_CATEGORY_OPTIONS = useCatalogOptions(
    "Subscription",
    DEFAULT_SUBSCRIPTION_CATEGORY_OPTIONS,
  );
  const router = useRouter();
  const { entries, deleteSubscription, loading, error, refetch } =
    useSubscriptionPreview();
  const [params, setParams] = useState<SubscriptionParams>({});
  const log = useSubscriptionLog(params);
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [picker, setPicker] = useState(false);
  const onChange = useCallback(
    (filters: IncomeLogFilters, search: string) =>
      setParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        categories: filters.categories.join(","),
        transactionMethods: filters.method,
        searchText: search,
      }),
    [],
  );
  const rows = (log.data?.pages || [])
    .flatMap((page) => page.subscription)
    .map(
      (row) =>
        entries.find((e) => e.id === row.subscriptionId) ||
        subscriptionRecord(row, SUBSCRIPTION_CATEGORY_OPTIONS),
    );
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );
  const start = range.startDate;
  const dates = entries.map((e) => e.startDate).sort();
  const stats = useMemo(
    () => buildSubscriptionOverview(entries, start, range.endDate, today),
    [entries, start, range.endDate, today],
  );
  const renewals = useMemo(
    () =>
      entries.flatMap((entry) =>
        (entry.alert.custom?.rows || []).flatMap((row) => {
          const scheduledAt = getAlertRowTimestamp(row);
          return scheduledAt === null || (!row.email && !row.call && !row.sms)
            ? []
            : [
                {
                  id: entry.id + ":" + row.id,
                  title: entry.serviceName,
                  subtitle: "Subscription reminder",
                  scheduledAt,
                },
              ];
        }),
      ),
    [entries],
  );
  const add = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "subscription" },
    });
  return (
    <>
      <TransactionHistoryScreen
        entity="Subscription"
        pageTitle="Subscription"
        logTitle="Subscription Log"
        entries={rows}
        remote={{
          loading: log.isPending,
          error: log.error,
          retry: () => {
            void log.refetch();
          },
          more: log.hasNextPage
            ? () => {
                if (!log.isFetchingNextPage) void log.fetchNextPage();
              }
            : undefined,
          fetchingMore: log.isFetchingNextPage,
          onChange,
        }}
        categoryOptions={SUBSCRIPTION_CATEGORY_OPTIONS}
        filterEntries={(rows) => rows}
        onAdd={add}
        onEdit={(id) =>
          router.push({ pathname: "/edit-subscription", params: { id } })
        }
        onDetails={(id) =>
          router.push({ pathname: "/subscription-details", params: { id } })
        }
        onDelete={deleteSubscription}
        emptyState={
          <TransactionEmptyState
            log
            message="You don't have any subscriptions yet."
          />
        }
        overview={
          <>
            <View className="gap-3">
              <TransactionOverviewHeader
                entity="Subscription"
                periodLabel={
                  [range.startDate || dates[0], range.endDate || dates.at(-1)]
                    .filter(Boolean)
                    .map((date) => formatDateOnly(date!))
                    .join(" - ") || "No recorded dates"
                }
                onAdd={add}
                onReports={() =>
                  router.push({
                    pathname: "/reports",
                    params: { tab: "subscription" },
                  })
                }
                onDateRange={() => setPicker(true)}
              />
              <DataRegion loading={loading} keepContentWhileLoading error={error} retry={refetch}>
                <View className="rounded-xl bg-inputField p-2">
                  <TransactionMetricCards
                    loading={loading}
                    valueSize="xs"
                    metrics={[
                      {
                        label: "Total Subscriptions",
                        value: String(stats.total).padStart(2, "0"),
                        background: "bg-incomeTotalBackground",
                        foreground: "text-incomeTotalText",
                      },
                      {
                        label: "Alerts Enabled",
                        value: String(stats.alertsEnabled).padStart(2, "0"),
                        background: "bg-subscriptionAlertBackground",
                        foreground: "text-subscriptionAlertText",
                      },
                    ]}
                  />
                </View>
              </DataRegion>
            </View>
            <DataRegion loading={loading} error={error} retry={refetch}>
              <UpcomingAlertSection
                title="Next Renewal Alert"
                alertType="subscription"
                categoryLabel="Subscription"
                alerts={renewals}
                emptyMessage="You don't have any saved subscription reminders yet."
              />
            </DataRegion>
          </>
        }
        renderEntry={(entry, onActions) => (
          <TransactionLogRow
            entity="Subscription"
            title={entry.serviceName}
            date={entry.startDate}
            dateLabel={formatDateOnly(entry.startDate)}
            amount={entry.amount}
            icon={<SubscriptionCategoryIcon category={entry.category} />}
            onActions={(anchor) => onActions(entry, anchor)}
            titleAccessory={<AlertChannelBadges alert={entry.alert} />}
          />
        )}
      />
      {picker && (
        <OverviewRangePicker
          value={range}
          onApply={setRange}
          onClose={() => setPicker(false)}
        />
      )}
    </>
  );
}
