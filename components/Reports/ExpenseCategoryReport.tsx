// Draws a category donut with an accessible selectable legend and an empty ring.
import ReportCategoryDonut from "@/components/Reports/ReportCategoryDonut";
import ExpenseChartSkeleton from "@/components/Reports/ExpenseChartSkeleton";
import ReportListModal from "@/components/Reports/ReportListModal";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  EXPENSE_REPORT_COLORS,
  type ExpenseReportGroup,
} from "@/utils/expenseReports";
import { useReportMoney } from "@/hooks/useReportMoney";
import type { ReportRange } from "@/utils/reports";
import { useEffect, useLayoutEffect, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";

function CategoryBody({
  rows,
  active,
  onReady,
  preparing,
}: {
  rows: ExpenseReportGroup[];
  active: boolean;
  onReady?: () => void;
  preparing: boolean;
}) {
  const formatIncomeAmount = useReportMoney();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (selectedId && !rows.some((row) => row.id === selectedId))
      setSelectedId(null);
  }, [rows, selectedId]);
  const [width, setWidth] = useState(0);
  const [canvasLaidOut, setCanvasLaidOut] = useState(false);
  const [ready, setReady] = useState(false);
  // A prewarmed chart stays covered until first selected. Once revealed, tab
  // departures do not reset it. The existing keyed body resets on data/filter changes.
  useLayoutEffect(() => {
    if (active && canvasLaidOut && !preparing) setReady(true);
  }, [active, canvasLaidOut, preparing]);
  const { fontScale } = useWindowDimensions();
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);
  const selected = rows.find((row) => row.id === selectedId);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const preferredRadius = 94.5 * Math.max(1, Math.min(fontScale, 1.4));
  const radius = Math.max(1, Math.min(preferredRadius, (width - 24) / 2));
  const select = (id: string) =>
    setSelectedId((current) => (current === id ? null : id));
  const renderRow = (row: ExpenseReportGroup) => (
    <ScalePressable
      key={row.id}
      disabled={!active}
      accessibilityRole="button"
      accessibilityLabel={`${row.name}: ${formatIncomeAmount(row.amount)}, ${row.percent.toFixed(1)} percent`}
      accessibilityState={{ selected: selectedId === row.id }}
      onPress={() => {
        select(row.id);
        setOpen(false);
      }}
      className="min-h-11 justify-center rounded-md px-1 web:cursor-pointer"
    >
      {({ pressed }) => (
        <View className="flex-row items-center gap-2">
          <View
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: row.color }}
          />
          <Text
            className={`min-w-0 flex-1 font-PlusJakartaSans-Regular text-xs ${pressed || selectedId === row.id ? "text-primaryGreen" : "text-primaryBlack"}`}
          >
            {row.name}
          </Text>
          <Text className="w-[30%] text-right font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
            {formatIncomeAmount(row.amount)}
          </Text>
          <Text className="w-[20%] text-right font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
            {row.percent.toFixed(1)}%
          </Text>
        </View>
      )}
    </ScalePressable>
  );
  return (
    <View
      className="gap-5"
      onLayout={({ nativeEvent: { layout } }) => {
        setWidth((current) =>
          Math.abs(current - layout.width) > 0.5 ? layout.width : current,
        );
      }}
    >
      {/* Reserve the final SVG diameter plus raised-slice clearance before width measurement. */}
      <View
        style={{ height: preferredRadius * 2 + 24 }}
        className="items-center justify-center"
      >
        {width > 40 && (
          <View
            style={{ opacity: ready ? 1 : 0 }}
            pointerEvents={ready && active && rows.length ? "auto" : "none"}
            accessibilityElementsHidden={!ready}
            importantForAccessibility={ready ? "auto" : "no-hide-descendants"}
          >
            <ReportCategoryDonut
              rows={rows}
              radius={radius}
              selectedId={selectedId}
              active={active}
              onSelect={select}
              onReady={() => {
                setCanvasLaidOut(true);
                onReady?.();
              }}
              preparing={preparing || !ready}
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
                  pointerEvents="none"
                  accessible
                  accessibilityLabel={
                    rows.length
                      ? `${selected?.name ?? "Total spending"}: ${formatIncomeAmount(selected?.amount ?? total)}`
                      : "No spending in this period"
                  }
                  style={{ width: radius * 1.45 }}
                  className="items-center gap-1 px-1"
                >
                  <Text
                    numberOfLines={2}
                    className="text-center font-PlusJakartaSans-medium-500 text-[10px] uppercase text-primaryGray"
                  >
                    {selected?.name ?? "Total Spending"}
                  </Text>
                  <Text
                    className="text-center font-PlusJakartaSans-SemiBold text-sm"
                    style={{ color: EXPENSE_REPORT_COLORS.total }}
                  >
                    {rows.length
                      ? formatIncomeAmount(selected?.amount ?? total)
                      : "N/A"}
                  </Text>
                  {selected && (
                    <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                      {selected.percent.toFixed(1)}%
                    </Text>
                  )}
                </View>
              </View>
            </ReportCategoryDonut>
          </View>
        )}
        {!ready && <ExpenseChartSkeleton active={active} kind="donut" />}
      </View>
      <View>
        {rows.length > 0 && (
          <ScalePressable
            disabled={!active || !selected}
            accessibilityRole="button"
            accessibilityLabel="Show total spending for all categories"
            accessibilityState={{ disabled: !active || !selected }}
            onPress={() => setSelectedId(null)}
            className="mb-3 min-h-11 items-center justify-center rounded-lg border border-inputFieldBorder bg-inputField px-3"
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
              {selected ? "Show total spending" : "Showing total spending"}
            </Text>
          </ScalePressable>
        )}
        <View className="mb-2 flex-row gap-2 border-b border-inputFieldBorder px-1 pb-3">
          <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
            Category
          </Text>
          <Text className="w-[30%] text-right font-PlusJakartaSans-Regular text-xs text-primaryBlack">
            Value
          </Text>
          <Text className="w-[20%] text-right font-PlusJakartaSans-Regular text-xs text-primaryBlack">
            %
          </Text>
        </View>
        {rows.length
          ? rows.slice(0, 5).map(renderRow)
          : Array.from({ length: 5 }, (_, index) => (
              <View
                key={index}
                className="min-h-8 flex-row items-center gap-2 px-1"
              >
                <View
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: EXPENSE_REPORT_COLORS.slices[index],
                  }}
                />
                <Text className="flex-1 text-xs text-primaryGray">-----</Text>
                <Text className="w-[30%] text-right text-xs text-primaryGray">
                  -----
                </Text>
                <Text className="w-[20%] text-right text-xs text-primaryGray">
                  -----
                </Text>
              </View>
            ))}
        {rows.length > 5 && (
          <ScalePressable
            disabled={!active}
            accessibilityRole="button"
            accessibilityLabel="See all category spending"
            onPress={() => setOpen(true)}
            className="min-h-11 items-end justify-center web:cursor-pointer"
          >
            {({ pressed }) => (
              <Text
                className={`font-PlusJakartaSans-Regular text-xs underline ${pressed ? "text-primaryGreen" : "text-primaryGray"}`}
              >
                See all
              </Text>
            )}
          </ScalePressable>
        )}
        {rows.length > 0 && (
          <Text className="mt-2 text-center font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
            Tap a slice or category for details. Use Show total spending to
            reset.
          </Text>
        )}
      </View>
      {open && active && (
        <ReportListModal
          title="Spending by Category"
          visible={open && active}
          onClose={() => setOpen(false)}
        >
          {rows.map(renderRow)}
        </ReportListModal>
      )}
    </View>
  );
}

export default function ExpenseCategoryReport({
  rows,
  range,
  active,
  onRangeChange,
  onReady,
  preparing = false,
}: {
  rows: ExpenseReportGroup[];
  range: ReportRange;
  active: boolean;
  onRangeChange: (range: ReportRange) => void;
  onReady?: () => void;
  preparing?: boolean;
}) {
  return (
    <View className="gap-5 rounded-2xl border border-inputFieldBorder bg-white px-3 py-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
        >
          Expense by Category ({rows.length})
        </Text>
        <ReportRangeField
          kind="expensePie"
          title="Expense category chart period"
          value={range}
          active={active}
          onChange={onRangeChange}
        />
      </View>
      <CategoryBody
        key={range}
        rows={rows}
        active={active}
        onReady={onReady}
        preparing={preparing}
      />
    </View>
  );
}
