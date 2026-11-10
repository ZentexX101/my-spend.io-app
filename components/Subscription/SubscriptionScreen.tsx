// Composes shared overview/log UI with local Subscription data and renewal dates.
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import UpcomingAlertSection from "@/components/Transactions/UpcomingAlertSection";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";
import {
  buildSubscriptionOverview,
  filterSubscriptionEntries,
  getSubscriptionChannels,
  getSubscriptionRenewals,
} from "@/utils/subscription";
import { formatDateOnly, toDateOnly } from "@/utils/date";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Text, View } from "react-native";
export default function SubscriptionScreen() {
  const router = useRouter();
  const { entries, deleteSubscription } = useSubscriptionPreview();
  const { showInfo } = useAlertDialog();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );
  const start = `${today.slice(0, 7)}-01`;
  const stats = useMemo(
    () => buildSubscriptionOverview(entries, start, today),
    [entries, start, today],
  );
  const renewals = useMemo(() => getSubscriptionRenewals(entries), [entries]);
  const add = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "subscription" },
    });
  const comingNext = (name: string) =>
    showInfo(
      `${name} is not connected yet. No API request or export has been made.`,
      name,
    );
  return (
    <TransactionHistoryScreen
      entity="Subscription"
      pageTitle="Subscription"
      logTitle="Subscription Log"
      entries={entries}
      categoryOptions={SUBSCRIPTION_CATEGORY_OPTIONS}
      filterEntries={filterSubscriptionEntries}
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
              periodLabel={`${formatDateOnly(start)} – ${formatDateOnly(today)}`}
              onAdd={add}
              onReports={() => comingNext("Subscription reports")}
              onDateRange={() => comingNext("Overview date selection")}
            />
            <View className="rounded-xl bg-inputField p-2">
              <TransactionMetricCards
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
          </View>
          <UpcomingAlertSection
            title="Next Renewal Alert"
            alertType="subscription"
            categoryLabel="Subscription"
            alerts={renewals}
            emptyMessage="You don't have any upcoming renewals yet."
          />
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
          titleAccessory={
            <>
              {getSubscriptionChannels(entry).map((channel) => (
                <View
                  key={channel}
                  className={`rounded-full px-1.5 py-0.5 ${channel === "Call" ? "bg-alertCallBackground" : channel === "SMS" ? "bg-alertSmsBackground" : "bg-lightPrimaryGreen"}`}
                >
                  <Text
                    className={`font-PlusJakartaSans-Regular text-[8px] ${channel === "Call" ? "text-alertCallText" : channel === "SMS" ? "text-alertSmsText" : "text-primaryGreen"}`}
                  >
                    {channel}
                  </Text>
                </View>
              ))}
            </>
          }
        />
      )}
    />
  );
}
