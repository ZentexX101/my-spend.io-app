import LoadingPulse from "@/components/ui/LoadingPulse";
// Selects Income chart details through date buttons instead of long-press gestures.
import ScalePressable from "@/components/ui/ScalePressable";
import ReportChartTooltip from "@/components/Reports/ReportChartTooltip";
import { useReportMoney } from "@/hooks/useReportMoney";
import { REPORT_COLORS, type IncomeReportPoint } from "@/utils/reports";
import { useEffect, useMemo, useRef, useState } from "react";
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
// Installed 1.4.81 has no exports restriction; avoid evaluating unrelated chart types.
import { LineChart } from "react-native-gifted-charts/dist/LineChart";

const PLOT_HEIGHT = 240;
const AXIS_WIDTH = 44;
const PLOT_CLEARANCE = 12;
const RIGHT_CLEARANCE = 6;
const REVEAL_DURATION = 1200;
const POINTER_SIZE = 20;
const POINTER_DOT_SIZE = 8;

const POINTER_COLORS = {
  background: "#FFF4E0",
  dot: "#FFA300",
  insetShadow: "inset 0px 4px 4px rgba(255,163,0,0.21)",
};

const SOURCE_DOTS: Record<string, string> = {
  Salary: "#FF8543",
  Freelance: "#B919C8",
  "Freelance / Gig": "#B919C8",
  "Business Income": "#0083FE",
};

interface ChartProps {
  points: IncomeReportPoint[];
  hasData: boolean;
  active: boolean;
  entryReady?: boolean;
  onReady?: () => void;
}

function IncomePointMarker() {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{
        width: POINTER_SIZE,
        height: POINTER_SIZE,
        borderRadius: POINTER_SIZE / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: POINTER_COLORS.background,
        boxShadow: POINTER_COLORS.insetShadow,
      }}
    >
      <View
        style={{
          width: POINTER_DOT_SIZE,
          height: POINTER_DOT_SIZE,
          borderRadius: POINTER_DOT_SIZE / 2,
          backgroundColor: POINTER_COLORS.dot,
        }}
      />
    </View>
  );
}

function BreakdownRow({
  name,
  amount,
  color,
}: {
  name: string;
  amount: number;
  color: string;
}) {
  const formatIncomeAmount = useReportMoney();

  return (
    <View className="min-h-6 flex-row items-center gap-1 py-1">
      <View
        className="h-1 w-1 rounded-full"
        style={{ backgroundColor: color }}
      />

      <Text
        numberOfLines={2}
        className="min-w-0 flex-1 font-PlusJakartaSans-Regular text-[9px] text-primaryGray"
      >
        {name}
      </Text>

      <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
        -
      </Text>

      <Text className="max-w-[45%] text-right font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
        {formatIncomeAmount(amount)}
      </Text>
    </View>
  );
}

function IncomePointerLabel({ point }: { point: IncomeReportPoint }) {
  const formatIncomeAmount = useReportMoney();

  const shown = point.breakdown.slice(0, 3);
  const other = point.breakdown
    .slice(3)
    .reduce((sum, item) => sum + item.amount, 0);

  return (
    <View className="p-1.5">
      <Text className="mb-1 font-PlusJakartaSans-medium-500 text-[9px] text-primaryGray">
        {point.dateLabel}
      </Text>

      {point.value === 0 ? (
        <Text className="py-2 font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          No income for this period.
        </Text>
      ) : (
        <>
          {shown.map((item) => (
            <BreakdownRow
              key={item.name}
              name={item.name}
              amount={item.amount}
              color={SOURCE_DOTS[item.name] ?? REPORT_COLORS.incomeLine}
            />
          ))}

          {other > 0 && (
            <BreakdownRow
              name="Other"
              amount={other}
              color={REPORT_COLORS.text}
            />
          )}
        </>
      )}

      <View className="mt-1 min-h-6 flex-row items-center gap-1 rounded-sm bg-inputField p-1">
        <Text className="min-w-0 flex-1 font-PlusJakartaSans-medium-500 text-[9px] text-primaryGray">
          Total Income
        </Text>

        <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
          -
        </Text>

        <Text className="max-w-[45%] text-right font-PlusJakartaSans-medium-500 text-[9px] text-primaryBlack">
          {formatIncomeAmount(point.value)}
        </Text>
      </View>
    </View>
  );
}

function SelectedIncomeTooltip({
  point,
  x,
  y,
  canvasWidth,
}: {
  point: IncomeReportPoint;
  x: number;
  y: number;
  canvasWidth: number;
}) {
  const formatIncomeAmount = useReportMoney();

  const description = [
    point.dateLabel,
    ...point.breakdown.map(
      (item) => `${item.name}: ${formatIncomeAmount(item.amount)}`,
    ),
    `Total income: ${formatIncomeAmount(point.value)}`,
  ].join(". ");

  return (
    <ReportChartTooltip
      x={x}
      y={y}
      canvasWidth={canvasWidth}
      description={description}
    >
      <IncomePointerLabel point={point} />
    </ReportChartTooltip>
  );
}

function ChartCanvas({
  points,
  hasData,
  active,
  width,
  fontScale,
  monthly,
  fitToWidth,
  entryReady = true,
  onReady,
}: ChartProps & {
  width: number;
  fontScale: number;
  monthly: boolean;
  fitToWidth: boolean;
}) {
  const formatIncomeAmount = useReportMoney();

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [atLatest, setAtLatest] = useState(true);
  const atLatestRef = useRef(true);
  const scrollOffset = useRef(0);
  const reduceMotion = useReducedMotion();
  const reveal = useSharedValue(!hasData || reduceMotion ? 1 : 0);

  const plotWidth = Math.max(1, width - AXIS_WIDTH);
  const chartWidth = Math.max(1, plotWidth - RIGHT_CLEARANCE);

  const labelHeight = Math.max(44, Math.ceil(44 * fontScale));
  const minimumSpacing = Math.max(
    44,
    Math.ceil((monthly ? 84 : 56) * fontScale),
  );

  // Each date button and its point share the same horizontal slot.
  const fittedSpacing = Math.max(
    1,
    (chartWidth - 12) / Math.max(1, points.length),
  );
  const spacing = fitToWidth
    ? fittedSpacing
    : Math.max(minimumSpacing, fittedSpacing);
  const edgeSpacing = spacing / 2 + 6;
  const contentWidth =
    edgeSpacing * 2 + Math.max(0, points.length - 1) * spacing;

  const canScrollChart = !fitToWidth && contentWidth > chartWidth + 1;

  const largest = Math.max(0, ...points.map((point) => point.value));
  const maxValue = largest > 0 ? Math.ceil((largest * 1.1) / 5) * 5 : 100;
  const visibleIndex = active ? selectedIndex : null;

  const chartData = useMemo(
    () =>
      points.map((point, index) => {
        const selected = visibleIndex === index;
        const fullLabel = point.dateLabel.replace(/,\s*\d{4}$/, "");
        // Two short lines let all seven dates fit without shrinking their text.
        const label = fitToWidth
          ? fullLabel.replace(/ (?=\d{1,2}$)/, "\n")
          : fullLabel;

        return {
          ...point,
          label: "",
          hideDataPoint: !selected,
          customDataPoint: () => <IncomePointMarker />,
          labelComponent: () => (
            <ScalePressable
              disabled={!active}
              accessibilityRole="button"
              accessibilityLabel={`${point.dateLabel}. Income ${formatIncomeAmount(point.value)}`}
              accessibilityHint={
                selected
                  ? "Tap again to hide income details."
                  : "Show income details for this period."
              }
              accessibilityState={{
                selected,
                expanded: selected,
                disabled: !active,
              }}
              onPress={() => {
                setSelectedIndex((current) =>
                  current === index ? null : index,
                );
              }}
              wrapperStyle={{
                width: spacing,
                height: labelHeight,
              }}
              className="items-center justify-center rounded-md border-b-2 px-1 web:cursor-pointer web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-primaryGreen"
              style={{
                width: spacing,
                minHeight: labelHeight,
                borderBottomColor: selected
                  ? POINTER_COLORS.dot
                  : REPORT_COLORS.transparent,
              }}
            >
              {({ pressed }) => (
                <Text
                  style={{ textAlign: "center" }}
                  className={`font-PlusJakartaSans-medium-500 text-[10px] ${
                    selected || pressed
                      ? "text-primaryGreen"
                      : "text-primaryGray"
                  }`}
                >
                  {label}
                </Text>
              )}
            </ScalePressable>
          ),
        };
      }),
    [
      points,
      visibleIndex,
      active,
      spacing,
      labelHeight,
      fitToWidth,
      formatIncomeAmount,
    ],
  );

  const selectedPoint =
    visibleIndex !== null ? points[visibleIndex] : undefined;

  const selectedX =
    AXIS_WIDTH +
    edgeSpacing +
    (visibleIndex ?? 0) * spacing -
    scrollOffset.current;

  const selectedY = selectedPoint
    ? 10 + PLOT_HEIGHT - (selectedPoint.value / maxValue) * PLOT_HEIGHT
    : 0;

  const handleChartScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const nextOffset = event.nativeEvent.contentOffset.x;
    const moved = Math.abs(nextOffset - scrollOffset.current) > 0.5;

    scrollOffset.current = nextOffset;
    const maximumOffset = Math.max(
      0,
      event.nativeEvent.contentSize.width -
        event.nativeEvent.layoutMeasurement.width,
    );
    const latest = nextOffset >= maximumOffset - 2;
    // Update the hint only on entering/leaving the end, not on every scroll frame.
    if (latest !== atLatestRef.current) {
      atLatestRef.current = latest;
      setAtLatest(latest);
    }

    // A new date tap opens details at its current visible position.
    if (moved && selectedIndex !== null) {
      setSelectedIndex(null);
    }
  };

  useEffect(() => {
    cancelAnimation(reveal);

    // Do not play underneath the initial skeleton. The existing animation
    // starts after the parent reveals the laid-out Income content.
    if (!entryReady) {
      reveal.value = !hasData || reduceMotion ? 1 : 0;
      return;
    }

    if (!hasData || reduceMotion) {
      reveal.value = 1;
      return;
    }

    reveal.value = 0;

    let activeEffect = true;
    let secondFrame: number | null = null;

    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        if (!activeEffect) return;
        reveal.value = withTiming(1, {
          duration: REVEAL_DURATION,
          easing: Easing.inOut(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        });
      });
    });

    return () => {
      activeEffect = false;
      cancelAnimationFrame(firstFrame);

      if (secondFrame !== null) {
        cancelAnimationFrame(secondFrame);
      }

      cancelAnimation(reveal);
    };
  }, [hasData, reduceMotion, reveal, plotWidth, entryReady]);

  const coverStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: reveal.value * plotWidth }],
  }));

  return (
    <View
      onLayout={() => {
        onReady?.();
      }}
    >
      <View
        style={{
          height: PLOT_HEIGHT + PLOT_CLEARANCE + labelHeight + 16,
          position: "relative",
        }}
      >
        <LineChart
          data={chartData}
          width={chartWidth}
          height={PLOT_HEIGHT}
          spacing={spacing}
          initialSpacing={edgeSpacing}
          endSpacing={edgeSpacing}
          disableScroll={!canScrollChart}
          // Longer ranges begin at the latest end; seven days stay fully visible.
          scrollToEnd={canScrollChart}
          scrollAnimation={false}
          nestedScrollEnabled
          bounces={false}
          overScrollMode="never"
          showScrollIndicator={canScrollChart}
          scrollEventThrottle={16}
          onScroll={handleChartScroll}
          areaChart
          isAnimated={false}
          animateOnDataChange={false}
          color={hasData ? REPORT_COLORS.incomeLine : REPORT_COLORS.transparent}
          thickness={3}
          hideDataPoints={false}
          dataPointsWidth={POINTER_SIZE}
          dataPointsHeight={POINTER_SIZE}
          startFillColor={REPORT_COLORS.incomeLine}
          endFillColor={REPORT_COLORS.white}
          startOpacity={hasData ? 0.24 : 0}
          endOpacity={0}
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
            color: REPORT_COLORS.text,
            fontFamily: "PlusJakartaSans-Regular",
            fontSize: 9,
          }}
          formatYLabel={(label) => formatIncomeAmount(Number(label), true)}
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
              height: PLOT_HEIGHT + PLOT_CLEARANCE,
              overflow: "hidden",
            }}
          >
            <Animated.View
              style={[
                {
                  width: plotWidth,
                  height: "100%",
                  backgroundColor: REPORT_COLORS.white,
                },
                coverStyle,
              ]}
            />
          </View>
        )}

        {selectedPoint && (
          <SelectedIncomeTooltip
            key={selectedPoint.dateLabel}
            point={selectedPoint}
            x={selectedX}
            y={selectedY}
            canvasWidth={width}
          />
        )}
      </View>

      <Text className="mt-1 text-center font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        {canScrollChart
          ? monthly
            ? atLatest
              ? "Swipe left for earlier months · Tap a month for details"
              : "Swipe sideways · Tap a month for details"
            : atLatest
              ? "Swipe left for earlier dates · Tap a date for details"
              : "Swipe sideways · Tap a date for details"
          : monthly
            ? "Tap a month for details"
            : "Tap a date to see income details."}
      </Text>
    </View>
  );
}

export default function IncomeReportChart({
  points,
  hasData,
  active,
  range,
  entryReady = true,
  onReady,
}: ChartProps & { range: string }) {
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();

  // Reset selection when the range or its actual data changes.
  const signature = JSON.stringify(
    points.map((point) => [point.dateLabel, point.value, point.breakdown]),
  );
  const canvasIdentity = `${range}:${signature}:${width}:${fontScale}`;
  const [readyCanvas, setReadyCanvas] = useState<string | null>(null);
  const canvasReady = readyCanvas === canvasIdentity;

  return (
    <View
      style={{ minHeight: PLOT_HEIGHT + 88 }}
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;

        setWidth((current) =>
          Math.abs(current - next) < 0.5 ? current : next,
        );
      }}
    >
      {width > 80 ? (
        <ChartCanvas
          entryReady={entryReady && canvasReady}
          onReady={() => {
            setReadyCanvas(canvasIdentity);
            onReady?.();
          }}
          key={`${range}:${signature}`}
          points={points}
          hasData={hasData}
          active={active}
          width={width}
          fontScale={fontScale}
          monthly={["thisYear", "lastYear", "lifetime"].includes(range)}
          fitToWidth={range === "7"}
        />
      ) : (
        <View style={{ height: PLOT_HEIGHT + 88 }} />
      )}
      {!canvasReady && (
        <View
          pointerEvents="none"
          accessibilityRole="progressbar"
          accessibilityLabel="Preparing Income chart"
          className="absolute inset-0 bg-white px-4 py-8"
        >
          <LoadingPulse active={active} className="gap-8">
            {[0, 1, 2, 3, 4].map((index) => (
              <View key={index} className="h-1 rounded bg-inputField" />
            ))}
          </LoadingPulse>
        </View>
      )}
    </View>
  );
}
