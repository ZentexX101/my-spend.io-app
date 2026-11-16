// Mounts the calendar and skeleton together; reveals after the month grid lays out.
import ChevronLeft from "@/assets/icons/transactions/calendar-chevron-left.svg";
import ChevronRight from "@/assets/icons/transactions/calendar-chevron-right.svg";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  createLocalDate,
  formatDateOnly,
  isDateKeyInBounds,
  parseDateOnly,
  toDateOnly,
} from "@/utils/date";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BackHandler,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";

const CALENDAR_ENTER = FadeIn.duration(120)
  .easing(Easing.out(Easing.quad))
  .reduceMotion(ReduceMotion.System);

const CALENDAR_LAYOUT = LinearTransition.duration(180)
  .easing(Easing.inOut(Easing.quad))
  .reduceMotion(ReduceMotion.System);

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const DAY_ROW_HEIGHT = 44;
const CALENDAR_CHROME_HEIGHT = 157;
const RANGE_HINT_HEIGHT = 28;
const EDGE_GAP = 12;
const POPUP_MAX_WIDTH = 358;
const DAY_CIRCLE_SIZE = 34;

const styles = StyleSheet.create({
  dayCircle: {
    width: DAY_CIRCLE_SIZE,
    height: DAY_CIRCLE_SIZE,
    borderRadius: DAY_CIRCLE_SIZE / 2,
    overflow: "hidden",
  },
});

interface DateRange {
  startDate: string;
  endDate: string;
}

interface BaseProps {
  // Optional development diagnostics; normal calendar callers stay silent.
  onTiming?: (stage: string) => void;
  anchor: LayoutRectangle;
  viewportHeight: number;
  minimumDate?: Date;
  // Omitted limits transactions to today; null permits future dates.
  maximumDate?: Date | null;
  onClose: () => void;
}

type CalendarDatePickerProps = BaseProps &
  (
    | {
        mode?: "single";
        value: string;
        onApply: (value: string) => void;
      }
    | {
        mode: "range";
        value: DateRange;
        viewportWidth: number;
        bottomClearance: number;
        onApply: (value: DateRange) => void;
      }
  );

function CalendarSkeleton({
  weekCount,
  isRange,
}: {
  weekCount: number;
  isRange: boolean;
}) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing calendar"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={StyleSheet.absoluteFillObject}
      className="overflow-hidden rounded-2xl bg-white pt-2"
    >
      <View className="h-12 flex-row items-center justify-between px-3">
        <View className="h-5 w-5 rounded bg-inputField" />
        <View className="h-4 w-32 rounded bg-inputField" />
        <View className="h-5 w-5 rounded bg-inputField" />
      </View>

      <View className="mx-3 border-b border-inputFieldBorder" />

      {isRange && (
        <View className="h-7 items-center justify-center">
          <View className="h-3 w-28 rounded bg-inputField" />
        </View>
      )}

      <View className="h-8 flex-row items-center px-2">
        {WEEKDAYS.map((weekday) => (
          <View
            key={weekday}
            className="items-center"
            style={{ width: "14.285714%" }}
          >
            <View className="h-2 w-5 rounded bg-inputField" />
          </View>
        ))}
      </View>

      <View className="flex-1 overflow-hidden">
        {Array.from({ length: weekCount }, (_, week) => (
          <View
            key={week}
            className="flex-row px-2"
            style={{ height: DAY_ROW_HEIGHT }}
          >
            {WEEKDAYS.map((weekday) => (
              <View
                key={weekday}
                className="items-center justify-center"
                style={{ width: "14.285714%" }}
              >
                <View className="h-6 w-6 rounded-full bg-inputField" />
              </View>
            ))}
          </View>
        ))}
      </View>

      <View className="items-end px-2 pb-3 pt-3">
        <View className="h-11 w-[120px] rounded bg-inputField" />
      </View>
    </View>
  );
}

export default function CalendarDatePicker(props: CalendarDatePickerProps) {
  const {
    anchor,
    viewportHeight,
    minimumDate,
    maximumDate = new Date(),
    onClose,
    onTiming,
  } = props;

  const maximumDateKey = maximumDate ? toDateOnly(maximumDate) : "9999-12-31";
  const minimumDateKey = minimumDate ? toDateOnly(minimumDate) : "0000-01-01";
  const isRange = props.mode === "range";

  const initialValue = isRange ? props.value.startDate : props.value;
  const savedDate = parseDateOnly(initialValue);
  const todayKey = toDateOnly(new Date());

  const fallbackKey =
    todayKey < minimumDateKey
      ? minimumDateKey
      : todayKey > maximumDateKey
        ? maximumDateKey
        : todayKey;

  const initialDate =
    savedDate &&
    isDateKeyInBounds(toDateOnly(savedDate), minimumDateKey, maximumDateKey)
      ? savedDate
      : parseDateOnly(fallbackKey)!;

  const [selectedDate, setSelectedDate] = useState(toDateOnly(initialDate));
  const [range, setRange] = useState<DateRange>(() =>
    props.mode === "range"
      ? { ...props.value }
      : { startDate: "", endDate: "" },
  );
  const [visibleMonth, setVisibleMonth] = useState(() =>
    createLocalDate(initialDate.getFullYear(), initialDate.getMonth(), 1),
  );

  const [ready, setReady] = useState(false);
  const closingRef = useRef(false);

  useLayoutEffect(() => {
    onTiming?.("calendar first layout-effect commit");
    onTiming?.("date buttons mounted with skeleton");
  }, [onTiming]);

  useLayoutEffect(() => {
    if (ready) onTiming?.("ready layout-effect commit / skeleton removed");
  }, [ready, onTiming]);

  useEffect(() => {
    onTiming?.("calendar mounted effect");
  }, [onTiming]);

  useEffect(() => {
    if (!ready || !onTiming) return;
    onTiming?.("ready committed / skeleton removed");
    const frame = requestAnimationFrame(() =>
      onTiming?.("first JS frame after ready"),
    );
    return () => cancelAnimationFrame(frame);
  }, [ready, onTiming]);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    onClose();
  }, [onClose]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        close();
        return true;
      },
    );

    return () => subscription.remove();
  }, [close]);

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstWeekday = createLocalDate(year, month, 1).getDay();
  const daysInMonth = createLocalDate(year, month + 1, 0).getDate();
  const weekCount = Math.ceil((firstWeekday + daysInMonth) / 7);

  const weeks = useMemo(
    () =>
      Array.from({ length: weekCount }, (_, week) =>
        Array.from({ length: 7 }, (_, weekday) => {
          const day = week * 7 + weekday - firstWeekday + 1;

          return day >= 1 && day <= daysInMonth
            ? createLocalDate(year, month, day)
            : null;
        }),
      ),
    [weekCount, firstWeekday, daysInMonth, year, month],
  );

  const nextMonth = createLocalDate(year, month + 1, 1);
  const canGoNext = toDateOnly(nextMonth) <= maximumDateKey;
  const canGoPrevious =
    !minimumDate ||
    toDateOnly(createLocalDate(year, month, 0)) >= minimumDateKey;

  const preferredHeight =
    CALENDAR_CHROME_HEIGHT +
    weekCount * DAY_ROW_HEIGHT +
    (isRange ? RANGE_HINT_HEIGHT : 0);

  let calendarLeft = anchor.x;
  let calendarWidth = anchor.width;
  let calendarTop: number;
  let calendarHeight: number;

  if (props.mode === "range") {
    const bottomLimit = viewportHeight - props.bottomClearance - EDGE_GAP;

    calendarHeight = Math.min(
      preferredHeight,
      Math.max(0, bottomLimit - EDGE_GAP),
    );
    calendarWidth = Math.max(
      0,
      Math.min(POPUP_MAX_WIDTH, props.viewportWidth - EDGE_GAP * 2),
    );
    calendarLeft = Math.max(
      EDGE_GAP,
      Math.min(
        anchor.x + (anchor.width - calendarWidth) / 2,
        props.viewportWidth - calendarWidth - EDGE_GAP,
      ),
    );
    calendarTop = Math.max(
      EDGE_GAP,
      Math.min(anchor.y, bottomLimit - calendarHeight),
    );
  } else {
    const fieldTop = Math.min(Math.max(anchor.y, 0), viewportHeight);
    const fieldBottom = Math.min(
      Math.max(anchor.y + anchor.height, 0),
      viewportHeight,
    );
    const spaceBelow = viewportHeight - fieldBottom;
    const spaceAbove = fieldTop;
    const openBelow = spaceBelow >= Math.min(preferredHeight, spaceAbove);

    calendarHeight = Math.min(
      preferredHeight,
      openBelow ? spaceBelow : spaceAbove,
    );
    calendarTop = openBelow ? fieldBottom : fieldTop - calendarHeight;
  }

  const selectDate = (dateKey: string) => {
    if (!isRange) {
      setSelectedDate(dateKey);
      return;
    }

    // A third tap starts a new range, preserving existing behavior.
    setRange((current) => {
      if (!current.startDate || current.endDate) {
        return { startDate: dateKey, endDate: "" };
      }

      return dateKey < current.startDate
        ? {
            startDate: dateKey,
            endDate: current.startDate,
          }
        : {
            startDate: current.startDate,
            endDate: dateKey,
          };
    });
  };

  // Start-only ranges remain valid for open-ended filters.
  const canApply =
    props.mode === "range"
      ? Boolean(
          isDateKeyInBounds(range.startDate, minimumDateKey, maximumDateKey) &&
          (!range.endDate ||
            (isDateKeyInBounds(range.endDate, minimumDateKey, maximumDateKey) &&
              range.endDate >= range.startDate &&
              range.endDate <= maximumDateKey)),
        )
      : isDateKeyInBounds(selectedDate, minimumDateKey, maximumDateKey);

  const applySelection = () => {
    if (!ready || !canApply || closingRef.current) return;

    if (props.mode === "range") {
      props.onApply({ ...range });
    } else {
      props.onApply(selectedDate);
    }

    close();
  };

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 30 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close calendar without applying"
        style={StyleSheet.absoluteFillObject}
        onPress={close}
      />

      <Animated.View
        entering={CALENDAR_ENTER}
        layout={CALENDAR_LAYOUT}
        accessibilityViewIsModal
        onLayout={() => {
          onTiming?.("skeleton shell laid out");
        }}
        className="absolute rounded-2xl border border-inputFieldBorder bg-white pt-2 shadow-xl shadow-primaryBlack/25"
        style={{
          top: calendarTop,
          left: calendarLeft,
          width: calendarWidth,
          height: calendarHeight,
        }}
      >
        <View
          className="flex-1"
          style={{ minHeight: 0, opacity: ready ? 1 : 0 }}
          pointerEvents={ready ? "auto" : "none"}
          accessibilityElementsHidden={!ready}
          importantForAccessibility={ready ? "auto" : "no-hide-descendants"}
          onLayout={(event) => {
            if (event.nativeEvent.layout.height > 0) {
              onTiming?.("calendar content laid out");
            }
          }}
        >
          <View className="h-12 flex-row items-center px-2">
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              accessibilityState={{ disabled: !canGoPrevious }}
              disabled={!canGoPrevious}
              className={`h-11 w-11 items-center justify-center web:cursor-pointer ${
                canGoPrevious ? "opacity-100" : "opacity-30"
              }`}
              onPress={() =>
                setVisibleMonth(createLocalDate(year, month - 1, 1))
              }
            >
              <ChevronLeft />
            </ScalePressable>

            <Text
              accessibilityRole="header"
              className="flex-1 text-center font-PlusJakartaSans-SemiBold text-base text-primaryGreen"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {visibleMonth.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </Text>

            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              accessibilityState={{ disabled: !canGoNext }}
              disabled={!canGoNext}
              className={`h-11 w-11 items-center justify-center web:cursor-pointer ${
                canGoNext ? "opacity-100" : "opacity-30"
              }`}
              onPress={() => setVisibleMonth(nextMonth)}
            >
              <ChevronRight />
            </ScalePressable>
          </View>

          <View className="mx-3 border-b border-inputFieldBorder" />

          {isRange && (
            <Text
              accessibilityLiveRegion="polite"
              className="h-7 pt-1 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray"
            >
              {!range.startDate
                ? "Select a start date"
                : !range.endDate
                  ? "Select an end date"
                  : "Range selected"}
            </Text>
          )}

          <View className="h-8 flex-row items-center px-2">
            {WEEKDAYS.map((weekday) => (
              <Text
                key={weekday}
                className="text-center font-PlusJakartaSans-medium-500 text-[10px] text-primaryBlack"
                style={{ width: "14.285714%" }}
              >
                {weekday}
              </Text>
            ))}
          </View>

          <ScrollView
            key={`${year}-${month}`}
            className="flex-1"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            onContentSizeChange={(_, height) => {
              if (height > 0) {
                onTiming?.("date grid content size callback");
              }
            }}
          >
            {/* At most six rows: render directly, scroll only if space is tight. */}
            <View
              onLayout={(event) => {
                if (event.nativeEvent.layout.height <= 0 || closingRef.current)
                  return;
                onTiming?.("date grid measured");
                if (!ready) {
                  onTiming?.("grid layout / ready update requested");
                  setReady(true);
                }
              }}
            >
              {weeks.map((week, weekIndex) => (
                <View
                  key={`${year}-${month}-${weekIndex}`}
                  className="flex-row px-2"
                  style={{ height: DAY_ROW_HEIGHT }}
                >
                  {week.map((date, index) => {
                    if (!date) {
                      return (
                        <View
                          key={`empty-${index}`}
                          style={{
                            width: "14.285714%",
                            height: DAY_ROW_HEIGHT,
                          }}
                        />
                      );
                    }

                    const dateKey = toDateOnly(date);
                    const isOutOfBounds = !isDateKeyInBounds(
                      dateKey,
                      minimumDateKey,
                      maximumDateKey,
                    );
                    const isEndpoint = isRange
                      ? dateKey === range.startDate || dateKey === range.endDate
                      : dateKey === selectedDate;
                    const isBetween =
                      isRange &&
                      Boolean(range.startDate && range.endDate) &&
                      dateKey > range.startDate &&
                      dateKey < range.endDate;

                    const content = (
                      <View
                        collapsable={false}
                        style={styles.dayCircle}
                        className={`items-center justify-center ${
                          isEndpoint
                            ? "bg-primaryGreen"
                            : isBetween
                              ? "bg-lightPrimaryGreen"
                              : ""
                        }`}
                      >
                        <Text
                          className={`font-PlusJakartaSans-medium-500 text-sm ${
                            isEndpoint
                              ? "text-white"
                              : isBetween
                                ? "text-primaryGreen"
                                : "text-primaryBlack"
                          }`}
                        >
                          {date.getDate()}
                        </Text>
                      </View>
                    );

                    // Disabled dates do not need press-animation worklets.
                    if (isOutOfBounds) {
                      return (
                        <View
                          key={dateKey}
                          accessible
                          accessibilityRole="button"
                          accessibilityLabel={formatDateOnly(dateKey)}
                          accessibilityState={{
                            disabled: true,
                            selected: isEndpoint || isBetween,
                          }}
                          className="items-center justify-center opacity-30"
                          style={{
                            width: "14.285714%",
                            height: DAY_ROW_HEIGHT,
                          }}
                        >
                          {content}
                        </View>
                      );
                    }

                    return (
                      <ScalePressable
                        key={dateKey}
                        wrapperStyle={{
                          width: "14.285714%",
                          height: DAY_ROW_HEIGHT,
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={formatDateOnly(dateKey)}
                        accessibilityState={{
                          selected: isEndpoint || isBetween,
                        }}
                        className="h-full w-full items-center justify-center web:cursor-pointer"
                        onPress={() => selectDate(dateKey)}
                      >
                        {content}
                      </ScalePressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>

          <View className="items-end px-2 pb-3 pt-3">
            <View className="w-[120px]">
              <CommonButton
                size="compact"
                buttonText="Apply"
                condition={!canApply}
                onPressFunc={applySelection}
              />
            </View>
          </View>
        </View>
        {!ready && <CalendarSkeleton weekCount={weekCount} isRange={isRange} />}
      </Animated.View>
    </View>
  );
}
