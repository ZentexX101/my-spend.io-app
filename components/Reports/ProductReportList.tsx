import ReportListModal from "@/components/Reports/ReportListModal";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import ScalePressable from "@/components/ui/ScalePressable";
import type { ProductReportRow } from "@/types/RemoteReport";
import { useReportMoney } from "@/hooks/useReportMoney";
import {
  formatProductReportDate,
  formatProductWarranty,
  productReportDays,
} from "@/utils/productReports";
import type { ReportRange } from "@/utils/reports";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

export default function ProductReportList({
  kind,
  entries,
  today,
  active,
  range,
  onRangeChange,
}: {
  kind: "soon" | "oldest" | "longest";
  entries: ProductReportRow[];
  today: string;
  active: boolean;
  range?: ReportRange;
  onRangeChange?: (range: ReportRange) => void;
}) {
  const formatIncomeAmount = useReportMoney();

  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);
  const title =
    kind === "soon"
      ? "Warranty Expired Soon"
      : kind === "oldest"
        ? "Oldest Products"
        : "Products with Longest Warranty";
  const limit = kind === "soon" ? 2 : 3;
  const renderRow = (entry: ProductReportRow) => {
    const days = productReportDays(today, entry.warrantyEndDate) ?? 0;
    return (
      <View
        key={entry.id}
        className="min-h-[64px] flex-row items-center gap-2 rounded-lg border border-inputFieldBorder bg-white p-2"
      >
        <ProductCategoryIcon category={entry.category} />
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
            {entry.name}
          </Text>
          <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
            {kind === "soon"
              ? entry.shopDetails || entry.category.name
              : `Warranty start: ${formatProductReportDate(entry.warrantyStartDate)}`}
          </Text>
          {kind === "soon" && (
            <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
              Ends: {formatProductReportDate(entry.warrantyEndDate)}
            </Text>
          )}
        </View>
        <View className="max-w-[38%] items-end">
          <Text
            className={`text-right font-PlusJakartaSans-medium-500 text-xs ${kind === "soon" ? "rounded bg-lightPrimaryGreen px-2 py-1 text-primaryGreen" : "text-primaryBlack"}`}
          >
            {kind === "soon"
              ? days === 0
                ? "Today"
                : `${days} ${days === 1 ? "day" : "days"} left`
              : kind === "oldest"
                ? formatIncomeAmount(entry.price)
                : formatProductWarranty(entry)}
          </Text>
        </View>
      </View>
    );
  };
  return (
    <View className="gap-4 rounded-2xl border border-inputFieldBorder bg-white px-3 py-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
        >
          {title}
        </Text>
        {range && onRangeChange && (
          <ReportRangeField
            title={`${title} period`}
            value={range}
            active={active}
            onChange={onRangeChange}
          />
        )}
        {kind === "soon" && entries.length > limit && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="See all expiring product warranties"
            disabled={!active}
            onPress={() => setOpen(true)}
            className="min-h-11 justify-center px-1"
          >
            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray underline">
              See all
            </Text>
          </ScalePressable>
        )}
      </View>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        {kind === "soon"
          ? "Warranties ending today or within the next 30 days."
          : kind === "oldest"
            ? "Oldest warranty start first within the selected period."
            : "Full warranty duration, within the selected start-date period."}
      </Text>
      {entries.length ? (
        <View className="gap-3">{entries.slice(0, limit).map(renderRow)}</View>
      ) : (
        <View className="min-h-[180px] items-center justify-center">
          <TransactionEmptyState
            message={
              kind === "soon"
                ? "No warranties are due to expire soon"
                : "No products available"
            }
          />
        </View>
      )}
      {kind !== "soon" && entries.length > limit && (
        <ScalePressable
          disabled={!active}
          accessibilityRole="button"
          accessibilityLabel={`See all ${title.toLowerCase()}`}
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
