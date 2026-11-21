import { useReportMoney } from "@/hooks/useReportMoney";
import ReportCategoryDonut from "@/components/Reports/ReportCategoryDonut";
import ExpenseChartSkeleton from "@/components/Reports/ExpenseChartSkeleton";
import ReportListModal from "@/components/Reports/ReportListModal";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import ScalePressable from "@/components/ui/ScalePressable";

import type { ReportRange } from "@/utils/reports";
import { useEffect, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";

interface Props {
  rows: {
    id: string;
    name: string;
    amount: number;
    percent: number;
    color: string;
  }[];
  title?: string;
  rangeKind?: "category" | "chart";
  monetary?: boolean;
  itemLabel?: string;
  groupLabel?: string;
  range: ReportRange;
  active: boolean;
  preparing: boolean;
  onChange: (range: ReportRange) => void;
  onReady: () => void;
}

function CategoryBody({
  rows,
  active,
  preparing,
  onReady,
  itemLabel,
  groupLabel,
  monetary,
}: Pick<Props, "rows" | "active" | "preparing" | "onReady"> & {
  itemLabel: string;
  groupLabel: string;
  monetary?: boolean;
}) {
  const formatIncomeAmount = useReportMoney();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (selectedId && !rows.some((row) => row.id === selectedId))
      setSelectedId(null);
  }, [rows, selectedId]);
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const preferredRadius = 94.5 * Math.max(1, Math.min(fontScale, 1.4));
  const radius = Math.max(1, Math.min(preferredRadius, (width - 24) / 2));
  const selected = rows.find((row) => row.id === selectedId);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const select = (id: string) =>
    setSelectedId((current) => (current === id ? null : id));
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);
  const renderRow = (row: Props["rows"][number]) => (
    <ScalePressable
      key={row.id}
      disabled={!active}
      accessibilityRole="button"
      accessibilityLabel={`${row.name}: ${monetary ? formatIncomeAmount(row.amount) : row.amount} ${itemLabel}, ${row.percent.toFixed(1)} percent`}
      accessibilityState={{ selected: selectedId === row.id }}
      onPress={() => {
        select(row.id);
        setOpen(false);
      }}
      className="min-h-11 flex-row items-center gap-2 rounded-md px-1 web:cursor-pointer"
    >
      <View
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: row.color }}
      />
      <Text
        className={`min-w-0 flex-1 font-PlusJakartaSans-Regular text-xs ${selectedId === row.id ? "text-primaryGreen" : "text-primaryBlack"}`}
      >
        {row.name}
      </Text>
      <Text className="w-[20%] text-right font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
        {row.amount}
      </Text>
      <Text className="w-[20%] text-right font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
        {row.percent.toFixed(1)}%
      </Text>
    </ScalePressable>
  );
  return (
    <View
      className="gap-5"
      onLayout={({ nativeEvent: { layout } }) => {
        setWidth((current) =>
          Math.abs(current - layout.width) > 0.5 ? layout.width : current,
        );
        if (layout.width > 0 && layout.width <= 40) onReady();
      }}
    >
      <View
        className="items-center justify-center"
        style={{ height: preferredRadius * 2 + 24 }}
      >
        {!canvasReady && (
          <View pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
            <ExpenseChartSkeleton active={active} kind="donut" />
          </View>
        )}
        {width > 40 && (
          <ReportCategoryDonut
            rows={rows}
            radius={radius}
            innerRatio={0.7}
            active={active}
            preparing={preparing}
            selectedId={selectedId}
            onSelect={select}
            onReady={() => {
              setCanvasReady(true);
              onReady();
            }}
          >
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                inset: 0,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                accessible
                accessibilityLabel={
                  rows.length
                    ? `${selected?.name ?? `Total ${itemLabel}`}: ${selected?.amount ?? total}`
                    : `No ${itemLabel} in this period`
                }
                style={{ width: radius * 1.4 }}
                className="items-center gap-1"
              >
                <Text
                  numberOfLines={2}
                  className="text-center font-PlusJakartaSans-Regular text-[10px] text-primaryGray"
                >
                  {selected?.name ?? `Total ${itemLabel}`}
                </Text>
                <Text className="text-center font-PlusJakartaSans-SemiBold text-3xl text-primaryBlack">
                  {rows.length
                    ? monetary
                      ? formatIncomeAmount(selected?.amount ?? total)
                      : (selected?.amount ?? total)
                    : "N/A"}
                </Text>
                {selected && (
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    {selected.percent.toFixed(1)}%
                  </Text>
                )}
              </View>
            </View>
          </ReportCategoryDonut>
        )}
      </View>
      {rows.length > 0 && (
        <ScalePressable
          disabled={!active || !selected}
          accessibilityRole="button"
          accessibilityLabel={`Show total ${itemLabel} for all ${groupLabel.toLowerCase()}`}
          accessibilityState={{ disabled: !active || !selected }}
          onPress={() => setSelectedId(null)}
          className="min-h-11 items-center justify-center rounded-lg border border-inputFieldBorder bg-inputField px-3"
        >
          <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
            {selected
              ? `Show total ${itemLabel}`
              : `Showing total ${itemLabel}`}
          </Text>
        </ScalePressable>
      )}
      <View>
        <View className="mb-2 flex-row gap-2 border-b border-inputFieldBorder px-1 pb-3">
          <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryGray">
            {groupLabel}
          </Text>
          <Text className="w-[20%] text-right font-PlusJakartaSans-Regular text-xs text-primaryGray">
            Value
          </Text>
          <Text className="w-[20%] text-right font-PlusJakartaSans-Regular text-xs text-primaryGray">
            %
          </Text>
        </View>
        {rows.length
          ? rows.slice(0, 4).map(renderRow)
          : Array.from({ length: 5 }, (_, index) => (
              <View key={index} className="min-h-8 flex-row gap-2 px-1">
                <Text className="flex-1 text-xs text-primaryGray">-----</Text>
                <Text className="w-[20%] text-right text-xs text-primaryGray">
                  -----
                </Text>
                <Text className="w-[20%] text-right text-xs text-primaryGray">
                  -----
                </Text>
              </View>
            ))}
        {rows.length > 4 && (
          <ScalePressable
            disabled={!active}
            accessibilityRole="button"
            accessibilityLabel={`See all ${groupLabel.toLowerCase()}`}
            onPress={() => setOpen(true)}
            className="min-h-11 items-end justify-center"
          >
            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray underline">
              See all
            </Text>
          </ScalePressable>
        )}
        {!!rows.length && (
          <Text className="mt-2 text-center font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
            Tap a slice or row for details. Use Show total {itemLabel} to reset.
          </Text>
        )}
      </View>
      <ReportListModal
        title={groupLabel}
        visible={active && open}
        onClose={() => setOpen(false)}
      >
        {rows.map(renderRow)}
      </ReportListModal>
    </View>
  );
}

export default function ReportCountBreakdown({
  rows,
  range,
  active,
  preparing,
  onChange,
  onReady,
  rangeKind = "category",
  monetary = false,
  title = "Products Categories",
  itemLabel = "products",
  groupLabel = "Categories",
}: Props) {
  return (
    <View className="gap-5 rounded-2xl border border-inputFieldBorder bg-white px-3 py-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
        >
          {title}
        </Text>
        <ReportRangeField
          kind={rangeKind}
          title={`${title} period`}
          value={range}
          active={active}
          onChange={onChange}
        />
      </View>
      <CategoryBody
        monetary={monetary}
        itemLabel={itemLabel}
        groupLabel={groupLabel}
        key={range}
        rows={rows}
        active={active}
        preparing={preparing}
        onReady={onReady}
      />
    </View>
  );
}
