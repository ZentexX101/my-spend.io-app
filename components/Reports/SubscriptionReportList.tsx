import ReportListModal from "@/components/Reports/ReportListModal";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ScalePressable from "@/components/ui/ScalePressable";
import type { SubscriptionReportRow } from "@/types/RemoteReport";
import { BILLING_FREQUENCY_OPTIONS } from "@/utils/constants/subscription";
import { useReportMoney } from "@/hooks/useReportMoney";
import { formatProductReportDate } from "@/utils/productReports";
import type { ReportRange } from "@/utils/reports";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

export default function SubscriptionReportList({
  entries,
  active,
  kind,
  range,
  onRangeChange,
}: {
  entries: SubscriptionReportRow[];
  active: boolean;
  kind: "upcoming" | "expensive";
  range?: ReportRange;
  onRangeChange?: (value: ReportRange) => void;
}) {
  const formatIncomeAmount = useReportMoney();

  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);
  const title =
    kind === "upcoming" ? "Upcoming payments" : "Most Expensive Subscriptions";
  const renderRow = (entry: SubscriptionReportRow) => (
    <View
      key={entry.id}
      className="min-h-[72px] flex-row items-center gap-2 rounded-lg border border-inputFieldBorder bg-white p-2"
    >
      <SubscriptionCategoryIcon category={entry.category} />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
          {entry.serviceName}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
          Next billing: {formatProductReportDate(entry.nextBillingDate)}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
          {entry.paymentMethod || "Payment method not set"}
          {entry.cardLastDigits ? " ???? " + entry.cardLastDigits : ""}
        </Text>
        <Text
          className={
            entry.isAutoRenewal
              ? "self-start rounded bg-lightPrimaryGreen px-1 font-PlusJakartaSans-Regular text-[9px] text-primaryGreen"
              : "self-start rounded bg-inputField px-1 font-PlusJakartaSans-Regular text-[9px] text-primaryGray"
          }
        >
          Auto: {entry.isAutoRenewal ? "On" : "Off"}
        </Text>
      </View>
      <View className="max-w-[35%] items-end gap-1">
        <Text className="text-right font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          {formatIncomeAmount(entry.amount)}
        </Text>
        <Text className="text-right font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
          /
          {
            BILLING_FREQUENCY_OPTIONS.find(
              (f) => f.id === entry.billingFrequency,
            )?.name
          }
        </Text>
      </View>
    </View>
  );
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
        >
          {title}
        </Text>
        {range && onRangeChange && (
          <ReportRangeField
            kind="chart"
            title={title + " period"}
            value={range}
            active={active}
            onChange={onRangeChange}
          />
        )}
      </View>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        {kind === "upcoming"
          ? "Server-selected subscriptions ordered by next billing date."
          : "Ranked by saved billing amount, not monthly equivalent. Period uses next payment date."}
      </Text>
      {entries.length ? (
        <View className="gap-3">{entries.slice(0, 3).map(renderRow)}</View>
      ) : (
        <View className="min-h-[180px] items-center justify-center">
          <TransactionEmptyState
            message={
              kind === "upcoming"
                ? "No upcoming subscription payments"
                : "No subscriptions in this period"
            }
          />
        </View>
      )}
      {entries.length > 3 && (
        <ScalePressable
          disabled={!active}
          accessibilityRole="button"
          accessibilityLabel={"See all " + title.toLowerCase()}
          onPress={() => setOpen(true)}
          className="min-h-11 items-end justify-center"
        >
          <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray underline">
            See all
          </Text>
        </ScalePressable>
      )}
      <ReportListModal
        title={title}
        visible={active && open}
        onClose={() => setOpen(false)}
      >
        <View className="gap-3">{entries.map(renderRow)}</View>
      </ReportListModal>
    </View>
  );
}
