// Mounts the calendar and skeleton together; reveals after the month grid lays out.
import ChevronLeft from "@/assets/icons/transactions/calendar-chevron-left.svg";
import ChevronRight from "@/assets/icons/transactions/calendar-chevron-right.svg";
import CommonButton from "@/components/CommonButton";
import { selectOverviewDate } from "@/utils/overviewRange";
import CalendarSkeleton from "@/components/ui/CalendarSkeleton";
import FlashCalendarGrid from "@/components/ui/FlashCalendarGrid";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  createLocalDate,
  isDateKeyInBounds,
  parseDateOnly,
  toDateOnly,
} from "@/utils/date";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
  type LayoutChangeEvent,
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

interface DateRange {
  startDate: string;
  endDate: string;
}

interface BaseProps {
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
        overviewInteraction?: boolean;
      }
  );

// Keep header actions separate from the calendar grid and its draft selection.
function CalendarHeader({
  visibleMonth,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
}: {
  visibleMonth: Date;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <View className="h-12 flex-row items-center px-2">
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        accessibilityState={{ disabled: !canGoPrevious }}
        disabled={!canGoPrevious}
        className={`h-11 w-11 items-center justify-center web:cursor-pointer ${
          canGoPrevious ? "opacity-100" : "opacity-30"
        }`}
        onPress={onPrevious}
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
        onPress={onNext}
      >
        <ChevronRight />
      </ScalePressable>
    </View>
  );
}

function CalendarFooter({
  canApply,
  onApply,
  onClear,
  canClear,
}: {
  canApply: boolean;
  onApply: () => void;
  onClear?: () => void;
  canClear?: boolean;
}) {
  return (
    <View
      className={
        onClear
          ? "flex-row items-center justify-end gap-2 px-2 pb-3 pt-3"
          : "items-end px-2 pb-3 pt-3"
      }
    >
      {onClear && (
        <View className="flex-1">
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Clear filter"
            disabledCondition1={!canClear}
            onPressFunc={onClear}
          />
        </View>
      )}
      <View className="w-[120px]">
        <CommonButton
          size="compact"
          buttonText="Apply"
          condition={!canApply}
          onPressFunc={onApply}
        />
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
  } = props;

  const maximumDateKey = maximumDate ? toDateOnly(maximumDate) : "9999-12-31";
  const minimumDateKey = minimumDate ? toDateOnly(minimumDate) : "0000-01-01";
  const isRange = props.mode === "range";
  const overviewInteraction =
    props.mode === "range" && !!props.overviewInteraction;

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
  const gridReadyRequested = useRef(false);
  const handleGridLayout = useCallback((event: LayoutChangeEvent) => {
    if (event.nativeEvent.layout.height <= 0 || closingRef.current) return;
    if (gridReadyRequested.current) return;
    gridReadyRequested.current = true;
    setReady(true);
  }, []);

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

  const selectDate = useCallback(
    (dateKey: string) => {
      if (
        closingRef.current ||
        !isDateKeyInBounds(dateKey, minimumDateKey, maximumDateKey)
      )
        return;
      if (!isRange) {
        setSelectedDate(dateKey);
        return;
      }

      // A third tap starts a new range, preserving existing behavior.
      setRange((current) => {
        if (overviewInteraction) return selectOverviewDate(current, dateKey);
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
    },
    [isRange, minimumDateKey, maximumDateKey, overviewInteraction],
  );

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
        >
          <CalendarHeader
            visibleMonth={visibleMonth}
            canGoPrevious={canGoPrevious}
            canGoNext={canGoNext}
            onPrevious={() =>
              setVisibleMonth(createLocalDate(year, month - 1, 1))
            }
            onNext={() => setVisibleMonth(nextMonth)}
          />

          <View className="mx-3 border-b border-inputFieldBorder" />

          {isRange && (
            <Text
              accessibilityLiveRegion="polite"
              className="h-7 pt-1 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray"
            >
              {!range.startDate
                ? overviewInteraction
                  ? "Choose a starting date"
                  : "Select a start date"
                : !range.endDate
                  ? overviewInteraction
                    ? "Choose an end date"
                    : "Select an end date"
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
          >
            <FlashCalendarGrid
              monthId={toDateOnly(visibleMonth)}
              minimumDateKey={minimumDateKey}
              maximumDateKey={maximumDateKey}
              selectedDate={selectedDate}
              isRange={isRange}
              startDate={range.startDate}
              endDate={range.endDate}
              onSelect={selectDate}
              onLayout={handleGridLayout}
            />
          </ScrollView>
          <CalendarFooter
            canApply={canApply}
            onApply={applySelection}
            canClear={
              props.mode === "range" &&
              !!(props.value.startDate || props.value.endDate)
            }
            onClear={
              overviewInteraction
                ? () => {
                    if (!ready || closingRef.current || props.mode !== "range")
                      return;
                    setRange({ startDate: "", endDate: "" });
                    props.onApply({ startDate: "", endDate: "" });
                    close();
                  }
                : undefined
            }
          />
        </View>
        {!ready && (
          <CalendarSkeleton
            weekCount={weekCount}
            isRange={isRange}
            width={Math.max(1, calendarWidth - 2)}
            height={Math.max(1, calendarHeight - 2)}
          />
        )}
      </Animated.View>
    </View>
  );
}
