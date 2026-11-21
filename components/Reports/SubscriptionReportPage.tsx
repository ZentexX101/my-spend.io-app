import useScreenRefresh from "@/hooks/useScreenRefresh";
// Dedicated server reports with independent ranges and region-only loading; chart internals stay presentational.
import RemoteReport from "./RemoteReport";
import {
  periods,
  subscriptions,
  summary as parseSummary,
} from "@/api/apis/reportService";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import { useReportMoney } from "@/hooks/useReportMoney";
import type { ReportRange } from "@/utils/reports";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";

import ReportCountBreakdown from "./ReportCountBreakdown";
import SubscriptionReportList from "./SubscriptionReportList";
export default function SubscriptionReportPage({
  active,
}: {
  active: boolean;
}) {
  const refresh = useScreenRefresh([{ queryKey: ["reports"], exact: false }], active);
  const formatIncomeAmount = useReportMoney();

  const [range, setRange] = useState<ReportRange>("7"),
    [expensive, setExpensive] = useState<ReportRange>("7");
  return (
    <ScrollView
      refreshControl={refresh.control}
      alwaysBounceVertical
      className="flex-1"
      nestedScrollEnabled
      directionalLockEnabled
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
    >
      {refresh.feedback}
      <RemoteReport
        path="/meta-for-subscription/subscription-summary"
        parse={(v) =>
          parseSummary(v, [
            "activeSubscriptions",
            "totalSubscriptions",
            "totalPaidAmount",
            "totalAutoRenewalPaidAmount",
          ])
        }
        active={active}
      >
        {(s) => (
          <View className="gap-2 rounded-lg bg-inputField p-2">
            <TransactionMetricCards
              metrics={[
                {
                  label: "Active Subscriptions",
                  value: String(s.activeSubscriptions),
                  background: "bg-lightPrimaryGreen",
                  foreground: "text-primaryGreen",
                },
                {
                  label: "Total Subscriptions",
                  value: String(s.totalSubscriptions),
                  background: "bg-incomeAverageBackground",
                  foreground: "text-incomeAverageText",
                },
              ]}
            />
            <TransactionMetricCards
              metrics={[
                {
                  label: "Recorded Amount",
                  value: formatIncomeAmount(s.totalPaidAmount),
                  background: "bg-destructiveLight",
                  foreground: "text-validationError",
                },
                {
                  label: "Auto-renewal Amount",
                  value: formatIncomeAmount(s.totalAutoRenewalPaidAmount),
                  background: "bg-incomeAverageBackground",
                  foreground: "text-incomeAverageText",
                },
              ]}
            />
          </View>
        )}
      </RemoteReport>
      <Text className="text-xs text-primaryGray">
        Amounts sum saved fees; they are not payment history.
      </Text>
      <RemoteReport
        path="/meta-for-subscription/upcoming-subscription"
        parse={subscriptions}
        active={active}
      >
        {(entries) => (
          <SubscriptionReportList
            entries={entries}
            active={active}
            kind="upcoming"
          />
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Payment Cycle",
          value: range,
          onChange: setRange,
          kind: "chart",
        }}
        path="/meta-for-subscription/subscription-pie-chart"
        params={{ days: range }}
        parse={periods}
        active={active}
        height={340}
      >
        {(sections) => (
          <>
            {sections.map((section) => (
              <ReportCountBreakdown
                key={section.label}
                title={
                  section.label
                    ? "Payment Cycle - " + section.label
                    : "Payment Cycle"
                }
                itemLabel="saved fees"
                groupLabel="Payment cycles"
                rangeKind="chart"
                monetary
                rows={section.rows}
                range={range}
                active={active}
                preparing={false}
                onChange={setRange}
                onReady={() => {}}
              />
            ))}
          </>
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Most Expensive Subscriptions",
          value: expensive,
          onChange: setExpensive,
          kind: "chart",
        }}
        path="/meta-for-subscription/top-expensive-subscriptions"
        params={{ days: expensive }}
        parse={subscriptions}
        active={active}
      >
        {(entries) => (
          <SubscriptionReportList
            entries={entries}
            active={active}
            kind="expensive"
            range={expensive}
            onRangeChange={setExpensive}
          />
        )}
      </RemoteReport>
    </ScrollView>
  );
}
