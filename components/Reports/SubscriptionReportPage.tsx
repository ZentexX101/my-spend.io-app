// Local Subscription reports prepare all sections beneath one body skeleton.
import ReportCountBreakdown from "@/components/Reports/ReportCountBreakdown";
import SubscriptionReportList from "@/components/Reports/SubscriptionReportList";
import ReportSkeleton from "@/components/Reports/ReportSkeleton";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import { toDateOnly } from "@/utils/date";
import { formatIncomeAmount } from "@/utils/income";
import {
  buildSubscriptionReportSummary,
  buildSubscriptionReportCycles,
  buildSubscriptionReportLists,
} from "@/utils/subscriptionReports";
import type { ReportRange } from "@/utils/reports";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
const PARTS = ["summary", "upcoming", "cycles", "expensive", "donut"];
export default function SubscriptionReportPage({
  active,
}: {
  active: boolean;
}) {
  const { entries } = useSubscriptionPreview();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  const [cycleRange, setCycleRange] = useState<ReportRange>("7");
  const [expensiveRange, setExpensiveRange] = useState<ReportRange>("7");
  const [layoutReady, setLayoutReady] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const measured = useRef(new Set<string>());
  const markReady = useCallback((part: string) => {
    measured.current.add(part);
    if (PARTS.every((name) => measured.current.has(name))) setLayoutReady(true);
  }, []);
  const onDonutReady = useCallback(() => markReady("donut"), [markReady]);
  const interactive = active && prepared;

  useEffect(() => {
    if (!active) return;
    const refresh = () => setToday(toDateOnly(new Date()));
    refresh();
    const timer = setInterval(refresh, 60000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [active]);

  useEffect(() => {
    if (!active || !layoutReady || prepared) return;
    let second: number | null = null;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setPrepared(true));
    });
    return () => {
      cancelAnimationFrame(first);
      if (second !== null) cancelAnimationFrame(second);
    };
  }, [active, layoutReady, prepared]);

  const summary = useMemo(
    () => buildSubscriptionReportSummary(entries, today),
    [entries, today],
  );
  const cycles = useMemo(
    () => buildSubscriptionReportCycles(entries, cycleRange, today),
    [entries, cycleRange, today],
  );
  const lists = useMemo(
    () => buildSubscriptionReportLists(entries, expensiveRange, today),
    [entries, expensiveRange, today],
  );
  const count = (value: number) => (summary.total ? String(value) : "N/A");
  const sections = [
    <View key="summary" className="gap-2 rounded-lg bg-inputField p-2">
      <TransactionMetricCards
        badgeRadius="default"
        metrics={[
          {
            label: "Active Subscriptions",
            value: count(summary.active),
            background: "bg-lightPrimaryGreen",
            foreground: "text-primaryGreen",
          },
          {
            label: "Total Subscriptions",
            value: count(summary.total),
            background: "bg-incomeAverageBackground",
            foreground: "text-incomeAverageText",
          },
        ]}
      />
      <TransactionMetricCards
        badgeRadius="default"
        metrics={[
          {
            label: "Recorded Amount",
            value: summary.total ? formatIncomeAmount(summary.recorded) : "N/A",
            background: "bg-destructiveLight",
            foreground: "text-validationError",
          },
          {
            label: "Auto renewable",
            value: count(summary.autoRenewal),
            background: "bg-incomeAverageBackground",
            foreground: "text-incomeAverageText",
          },
        ]}
      />
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        Summary includes all tracked subscriptions. Active means started and not
        ended. Recorded amount sums saved billing amounts across cycles; it is
        not payment history.
      </Text>
    </View>,
    <SubscriptionReportList
      key="upcoming"
      kind="upcoming"
      entries={lists.upcoming}
      active={interactive}
    />,
    <View key="cycles" className="gap-2">
      <ReportCountBreakdown
        title="Payment Cycle"
        itemLabel="subscriptions"
        groupLabel="Payment cycles"
        rows={cycles}
        range={cycleRange}
        onChange={setCycleRange}
        active={interactive}
        preparing={!prepared}
        onReady={onDonutReady}
      />
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        Counts subscriptions by billing cycle. Period uses subscription start
        date.
      </Text>
    </View>,
    <SubscriptionReportList
      key="expensive"
      kind="expensive"
      entries={lists.expensive}
      active={interactive}
      range={expensiveRange}
      onRangeChange={setExpensiveRange}
    />,
  ];
  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        style={{ opacity: prepared ? 1 : 0 }}
        pointerEvents={prepared ? "auto" : "none"}
        accessibilityElementsHidden={!prepared}
        importantForAccessibility={prepared ? "auto" : "no-hide-descendants"}
        scrollEnabled={prepared}
        removeClippedSubviews={false}
        nestedScrollEnabled
        directionalLockEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      >
        {sections.map((section) => (
          <View
            key={section.key}
            onLayout={() => markReady(String(section.key))}
          >
            {section}
          </View>
        ))}
      </ScrollView>
      {!prepared && (
        <View className="absolute inset-0 bg-white">
          <ReportSkeleton active={active} />
        </View>
      )}
    </View>
  );
}
