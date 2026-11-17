// Compares two local Expense periods with the accepted date-tap/scroll/reveal UX.
import ReportChartTooltip from "@/components/Reports/ReportChartTooltip";
import ExpenseChartSkeleton from "@/components/Reports/ExpenseChartSkeleton";
import ReportRangeField from "@/components/Reports/ReportRangeField";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  EXPENSE_REPORT_COLORS as COLORS,
  type ExpenseComparisonPoint,
} from "@/utils/expenseReports";
import { formatIncomeAmount } from "@/utils/income";
import { type ChartReportRange, type IncomeReportPoint } from "@/utils/reports";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { LineChart } from "react-native-gifted-charts/dist/LineChart";

const PLOT_HEIGHT = 240;
const AXIS_WIDTH = 44;
const REVEAL_DURATION = 1200;
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function PointMarker({ color }: { color: string }) {
  return (
    <View
      pointerEvents="none"
      className="h-5 w-5 items-center justify-center rounded-full"
      style={{ backgroundColor: color }}
    >
      <View className="h-2 w-2 rounded-full bg-white" />
    </View>
  );
}

function PeriodDetails({
  point,
  color,
}: {
  point: IncomeReportPoint;
  color: string;
}) {
  const shown = point.breakdown.slice(0, 3);
  const rest = point.breakdown
    .slice(3)
    .reduce((sum, row) => sum + row.amount, 0);
  const rows = rest > 0 ? [...shown, { name: "Other", amount: rest }] : shown;
  return (
    <View className="gap-1 p-2">
      <Text
        className="font-PlusJakartaSans-SemiBold text-[10px]"
        style={{ color }}
      >
        {point.dateLabel}
      </Text>
      {rows.length ? (
        rows.map((row) => (
          <View key={row.name} className="min-h-6 flex-row items-center gap-1">
            <View
              className="h-1 w-1 rounded-full"
              style={{ backgroundColor: color }}
            />
            <Text className="min-w-0 flex-1 font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
              {row.name}
            </Text>
            <Text className="max-w-[45%] text-right font-PlusJakartaSans-Regular text-[9px] text-primaryBlack">
              {formatIncomeAmount(row.amount)}
            </Text>
          </View>
        ))
      ) : (
        <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
          No expense
        </Text>
      )}
      <View className="min-h-6 flex-row items-center gap-1 rounded-sm bg-inputField p-1">
        <Text className="min-w-0 flex-1 font-PlusJakartaSans-medium-500 text-[9px] text-primaryGray">
          Total Expense
        </Text>
        <Text className="max-w-[45%] text-right font-PlusJakartaSans-medium-500 text-[9px] text-primaryBlack">
          {formatIncomeAmount(point.value)}
        </Text>
      </View>
    </View>
  );
}

function ComparisonCanvas({
  points,
  hasData,
  active,
  width,
  fontScale,
  monthly,
  fitToWidth,
  onReady,
  preparing,
}: {
  points: ExpenseComparisonPoint[];
  hasData: boolean;
  active: boolean;
  width: number;
  fontScale: number;
  monthly: boolean;
  fitToWidth: boolean;
  onReady?: () => void;
  preparing: boolean;
}) {
  const hasPlayed = useRef(false);
  const [canvasLaidOut, setCanvasLaidOut] = useState(false);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (active && canvasLaidOut && !preparing) setReady(true);
  }, [active, canvasLaidOut, preparing]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const scrollOffset = useRef(0);
  const [atLatest, setAtLatest] = useState(true);
  const atLatestRef = useRef(true);
  const reduceMotion = useReducedMotion();
  const reveal = useSharedValue(
    !preparing && ready && (!hasData || reduceMotion) ? 1 : 0,
  );
  const plotWidth = Math.max(1, width - AXIS_WIDTH);
  const chartWidth = Math.max(1, plotWidth - 6);
  const labelHeight = Math.max(44, Math.ceil(44 * fontScale));
  const fittedSpacing = Math.max(
    1,
    (chartWidth - 12) / Math.max(1, points.length),
  );
  const spacing = fitToWidth
    ? fittedSpacing
    : Math.max(Math.ceil((monthly ? 72 : 52) * fontScale), 44, fittedSpacing);
  const edgeSpacing = spacing / 2 + 6;
  const canScroll =
    !fitToWidth &&
    edgeSpacing * 2 + Math.max(0, points.length - 1) * spacing > chartWidth + 1;
  const visibleIndex = active ? selectedIndex : null;
  const largest = Math.max(
    0,
    ...points.flatMap((point) => [point.current.value, point.previous.value]),
  );
  const maxValue = largest > 0 ? Math.ceil((largest * 1.1) / 5) * 5 : 100;
  const data = useMemo(
    () =>
      points.map((point, index) => ({
        value: point.current.value,
        hideDataPoint: visibleIndex !== index,
        customDataPoint: () => <PointMarker color={COLORS.currentPeriod} />,
        labelComponent: () => (
          <ScalePressable
            disabled={!active}
            accessibilityRole="button"
            accessibilityLabel={`${point.current.dateLabel}: ${formatIncomeAmount(point.current.value)}; ${point.previous.dateLabel}: ${formatIncomeAmount(point.previous.value)}`}
            accessibilityHint="Tap to show or hide comparison details."
            accessibilityState={{
              selected: visibleIndex === index,
              disabled: !active,
            }}
            onPress={() =>
              setSelectedIndex((current) => (current === index ? null : index))
            }
            wrapperStyle={{ width: spacing, height: labelHeight }}
            className="items-center justify-center rounded-md border-b-2 px-1 web:cursor-pointer web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-primaryGreen"
            style={{
              width: spacing,
              minHeight: labelHeight,
              borderBottomColor:
                visibleIndex === index ? COLORS.currentPeriod : "transparent",
            }}
          >
            {({ pressed }) => (
              <Text
                className={`text-center font-PlusJakartaSans-Regular text-[10px] ${pressed || visibleIndex === index ? "text-primaryGreen" : "text-primaryGray"}`}
              >
                {fitToWidth
                  ? point.current.dateLabel
                      .replace(/,\s*\d{4}$/, "")
                      .replace(/ (?=\d{1,2}$)/, "\n")
                  : point.label}
              </Text>
            )}
          </ScalePressable>
        ),
      })),
    [points, visibleIndex, active, spacing, labelHeight, fitToWidth],
  );
  const previousData = useMemo(
    () =>
      points.map((point, index) => ({
        value: point.previous.value,
        hideDataPoint: visibleIndex !== index,
        customDataPoint: () => <PointMarker color={COLORS.previousPeriod} />,
      })),
    [points, visibleIndex],
  );

  useEffect(() => {
    cancelAnimation(reveal);
    if (preparing || !ready) {
      reveal.value = 0;
      return;
    }
    if (!active || !hasData || reduceMotion) {
      reveal.value = 1;
      return;
    }
    // Keep a revisited chart stable instead of resetting it after swipe settle.
    if (hasPlayed.current) {
      reveal.value = 1;
      return;
    }
    hasPlayed.current = true;
    reveal.value = 0;
    let running = true;
    let secondFrame: number | null = null;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        if (running)
          reveal.value = withTiming(1, {
            duration: REVEAL_DURATION,
            easing: Easing.inOut(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          });
      });
    });
    return () => {
      running = false;
      cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) cancelAnimationFrame(secondFrame);
      cancelAnimation(reveal);
    };
  }, [active, preparing, ready, hasData, reduceMotion, reveal, plotWidth]);
  const coverStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: reveal.value * plotWidth }],
  }));
  const selected = visibleIndex !== null ? points[visibleIndex] : undefined;
  const x =
    AXIS_WIDTH +
    edgeSpacing +
    (visibleIndex ?? 0) * spacing -
    scrollOffset.current;
  const y = selected
    ? 10 +
      PLOT_HEIGHT -
      (Math.max(selected.current.value, selected.previous.value) / maxValue) *
        PLOT_HEIGHT
    : 0;
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.x;
    const moved = Math.abs(next - scrollOffset.current) > 0.5;
    scrollOffset.current = next;
    const maximum = Math.max(
      0,
      event.nativeEvent.contentSize.width -
        event.nativeEvent.layoutMeasurement.width,
    );
    const latest = maximum - next < 12;
    if (latest !== atLatestRef.current) {
      atLatestRef.current = latest;
      setAtLatest(latest);
    }
    if (moved && selectedIndex !== null) setSelectedIndex(null);
  };
  return (
    <View>
      <View style={{ height: PLOT_HEIGHT + labelHeight + 28 }}>
        <View
          onLayout={() => {
            setCanvasLaidOut(true);
            onReady?.();
          }}
          pointerEvents={ready ? "auto" : "none"}
          accessibilityElementsHidden={!ready}
          importantForAccessibility={ready ? "auto" : "no-hide-descendants"}
          style={{
            height: PLOT_HEIGHT + labelHeight + 28,
            position: "relative",
            opacity: ready ? 1 : 0,
          }}
        >
          <LineChart
            data={data}
            data2={previousData}
            width={chartWidth}
            height={PLOT_HEIGHT}
            spacing={spacing}
            initialSpacing={edgeSpacing}
            endSpacing={edgeSpacing}
            disableScroll={!canScroll}
            scrollToEnd={canScroll}
            scrollAnimation={false}
            nestedScrollEnabled
            bounces={false}
            overScrollMode="never"
            showScrollIndicator={canScroll}
            scrollEventThrottle={16}
            onScroll={onScroll}
            areaChart
            isAnimated={false}
            animateOnDataChange={false}
            color1={hasData ? COLORS.currentPeriod : "transparent"}
            color2={hasData ? COLORS.previousPeriod : "transparent"}
            startFillColor1={COLORS.currentPeriod}
            startFillColor2={COLORS.previousPeriod}
            endFillColor1="white"
            endFillColor2="white"
            startOpacity={hasData ? 0.2 : 0}
            endOpacity={0}
            thickness={2.5}
            hideDataPoints={false}
            dataPointsHeight={20}
            dataPointsWidth={20}
            maxValue={maxValue}
            noOfSections={5}
            hideRules
            xAxisThickness={0}
            yAxisThickness={0}
            yAxisExtraHeight={0}
            overflowTop={0}
            xAxisLabelsHeight={labelHeight}
            xAxisLabelsVerticalShift={Math.max(0, labelHeight - 24)}
            yAxisLabelWidth={AXIS_WIDTH}
            yAxisTextStyle={{
              color: "#545454",
              fontFamily: "PlusJakartaSans-Regular",
              fontSize: 9,
            }}
            formatYLabel={(label) => `$${compact.format(Number(label))}`}
          />
          {hasData && !reduceMotion && (
            <View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                position: "absolute",
                left: AXIS_WIDTH,
                top: 0,
                width: plotWidth,
                height: PLOT_HEIGHT + 12,
                overflow: "hidden",
              }}
            >
              <Animated.View
                style={[
                  {
                    width: plotWidth,
                    height: "100%",
                    backgroundColor: "white",
                  },
                  coverStyle,
                ]}
              />
            </View>
          )}
          {selected && (
            <ReportChartTooltip
              key={selected.current.dateLabel}
              x={x}
              y={y}
              canvasWidth={width}
              maximumWidth={200}
              description={`${selected.current.dateLabel}, ${formatIncomeAmount(selected.current.value)}. Compared with ${selected.previous.dateLabel}, ${formatIncomeAmount(selected.previous.value)}.`}
            >
              <PeriodDetails
                point={selected.current}
                color={COLORS.currentPeriod}
              />
              <View className="border-t border-inputFieldBorder" />
              <PeriodDetails
                point={selected.previous}
                color={COLORS.previousPeriod}
              />
            </ReportChartTooltip>
          )}
        </View>
        {!ready && <ExpenseChartSkeleton kind="line" />}
      </View>
      <Text className="mt-1 text-center font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        {canScroll
          ? monthly
            ? atLatest
              ? "Swipe left for earlier months · Tap a month for details"
              : "Swipe sideways · Tap a month for details"
            : atLatest
              ? "Swipe left for earlier dates · Tap a date for details"
              : "Swipe sideways · Tap a date for details"
          : monthly
            ? "Tap a month for details"
            : "Tap a date for details"}
      </Text>
    </View>
  );
}

export default function ExpenseComparisonChart({
  points,
  hasData,
  active,
  range,
  onRangeChange,
  onReady,
  preparing = false,
}: {
  points: ExpenseComparisonPoint[];
  hasData: boolean;
  active: boolean;
  range: ChartReportRange;
  onRangeChange: (range: ChartReportRange) => void;
  onReady?: () => void;
  preparing?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const signature = JSON.stringify(points);
  const first = points[0];
  const last = points[points.length - 1];
  const currentLabel =
    first && last
      ? `Current: ${first.current.dateLabel} to ${last.current.dateLabel}`
      : "Current period";
  const previousLabel =
    first && last
      ? `Previous: ${first.previous.dateLabel} to ${last.previous.dateLabel}`
      : "Previous period";
  return (
    <View className="gap-4 rounded-2xl border border-inputFieldBorder bg-white px-3 py-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
        >
          Expense Overview
        </Text>
        <ReportRangeField
          title="Expense comparison period"
          value={range}
          active={active}
          allowLifetime={false}
          onChange={(value) => {
            if (value !== "lifetime") onRangeChange(value);
          }}
        />
      </View>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        Compare the selected period with the preceding {range} days. Tap a date
        to see both amounts.
      </Text>
      <View className="gap-2">
        {[
          { label: currentLabel, color: COLORS.currentPeriod },
          { label: previousLabel, color: COLORS.previousPeriod },
        ].map((item) => (
          <View key={item.label} className="flex-row items-center gap-1">
            <View
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
              {item.label}
            </Text>
          </View>
        ))}
      </View>
      <View
        onLayout={(event) => {
          const next = event.nativeEvent.layout.width;
          setWidth((current) =>
            Math.abs(current - next) < 0.5 ? current : next,
          );
        }}
        style={{
          minHeight: PLOT_HEIGHT + Math.max(44, Math.ceil(44 * fontScale)) + 28,
        }}
      >
        {width > 80 ? (
          <ComparisonCanvas
            key={`${range}:${signature}`}
            points={points}
            hasData={hasData}
            active={active}
            width={width}
            fontScale={fontScale}
            monthly={range === "365"}
            fitToWidth={range === "7"}
            onReady={onReady}
            preparing={preparing}
          />
        ) : (
          <ExpenseChartSkeleton kind="line" />
        )}
      </View>
      {!hasData && (
        <Text className="text-center font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          No expenses in either period.
        </Text>
      )}
    </View>
  );
}
