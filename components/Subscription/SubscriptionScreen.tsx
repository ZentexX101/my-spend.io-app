import useReadFetching from "@/hooks/useReadFetching";
import useLogParams from "@/hooks/useLogParams";
import { useSubscriptionLog } from "@/hooks/useSubscriptionData";
import {
  subscriptionRecord,
  type SubscriptionParams,
} from "@/api/apis/subscriptionService";
import type { IncomeLogFilters } from "@/types/Income";
import InlineRetry from "@/components/ui/InlineRetry";
import LoadingPulse from "@/components/ui/LoadingPulse";
import OverviewRangePicker from "@/components/ui/OverviewRangePicker";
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
import {
  buildSubscriptionOverview,
  getUpcomingSubscriptions,
} from "@/utils/subscription";
import { formatDateOnly, toDateOnly, parseDateOnly } from "@/utils/date";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
export default function SubscriptionScreen() {
  const SUBSCRIPTION_CATEGORY_OPTIONS = useCatalogOptions(
    "Subscription",
    DEFAULT_SUBSCRIPTION_CATEGORY_OPTIONS,
  );
  const router = useRouter();
  const {
    entries,
    deleteSubscription,
    dataLoading: initialDataLoading,
    dataError,
    hasData,
    refetchData,
  } = useSubscriptionPreview();
  const fetching = useReadFetching([["subscriptions", "collection"]]);
  const dataLoading = initialDataLoading || fetching;
  const [params, setParams] = useLogParams<SubscriptionParams>({ page: 1 });
  const log = useSubscriptionLog(params);
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [picker, setPicker] = useState(false);
  const onChange = useCallback(
    (filters: IncomeLogFilters, search: string) =>
      setParams({
        page: 1,
        startDate: filters.startDate,
        endDate: filters.endDate,
        categories: filters.categories.join(","),
        transactionMethods: filters.method,
        searchText: search,
      }),
    [setParams],
  );
  const rows = (log.data?.subscription || []).map(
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
      getUpcomingSubscriptions(
        entries.filter(
          (entry) =>
            (!range.startDate || entry.startDate >= range.startDate) &&
            (!range.endDate || entry.startDate <= range.endDate),
        ),
        today,
      ).map((entry) => {
        const date = parseDateOnly(entry.nextBillingDate)!;
        // Billing dates are date-only, not configured alarm times. Keep today's renewal visible all day.
        date.setHours(23, 59, 59, 999);
        return {
          id: entry.id,
          title: entry.serviceName,
          scheduledAt: date.getTime(),
        };
      }),
    [entries, range.startDate, range.endDate, today],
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
          refreshScope: ["subscriptions", "log", log.request],
          loading: log.isPending || log.isFetching,
          error: log.error,
          retry: () => {
            void log.refetch();
          },
          page: params.page ?? 1,
          total: log.total,
          pageSize: 10,
          fetching: log.isFetching,
          onPageChange: (page) =>
            setParams((current) => ({ ...current, page })),
          overlayOpen: picker,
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
              <>
                {!!dataError && (
                  <InlineRetry
                    message="Could not refresh subscriptions."
                    onRetry={refetchData}
                  />
                )}
                {(!dataError || hasData) && (
                  <View className="rounded-xl bg-inputField p-2">
                    <TransactionMetricCards
                      loading={dataLoading}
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
                )}
              </>
            </View>
            {(!dataError || hasData) &&
              (dataLoading ? (
                <LoadingPulse
                  accessibilityLabel="Loading upcoming renewals"
                  className="h-20 rounded-lg bg-inputField"
                />
              ) : (
                <UpcomingAlertSection
                  key={range.startDate + ":" + range.endDate}
                  title="Next Renewal Alert"
                  alertType="subscription"
                  categoryLabel="Subscription"
                  alerts={renewals}
                  expandable
                  emptyMessage="You don't have any upcoming renewals."
                />
              ))}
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
