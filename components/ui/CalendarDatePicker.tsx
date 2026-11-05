// Displays a single-date or range calendar with Apply-to-confirm selection.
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
import { useEffect, useMemo, useState } from "react";
import {
  BackHandler,
  Pressable,
  FlatList,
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
  // Keep native geometry stable when a previously transparent date becomes selected.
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
  anchor: LayoutRectangle;
  viewportHeight: number;
  minimumDate?: Date;
  // Omitted keeps the existing transaction limit (today); null permits future dates.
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

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onClose();
        return true;
      },
    );

    return () => subscription.remove();
  }, [onClose]);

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
    // Keep the popup inside the screen and above the bottom navigation.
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
    // Preserve the existing single-date calendar's anchored placement.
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

    // Preserve office behaviour: a third tap starts a fresh range.
    setRange((current) => {
      if (!current.startDate || current.endDate) {
        return { startDate: dateKey, endDate: "" };
      }

      return dateKey < current.startDate
        ? { startDate: dateKey, endDate: current.startDate }
        : { startDate: current.startDate, endDate: dateKey };
    });
  };

  // Office behaviour also permits a start-only, open-ended filter.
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
    if (!canApply) return;

    if (props.mode === "range") {
      props.onApply({ ...range });
    } else {
      props.onApply(selectedDate);
    }

    onClose();
  };

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 30 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close calendar without applying"
        style={StyleSheet.absoluteFillObject}
        onPress={onClose}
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
        <View className="h-12 flex-row items-center px-2">
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            accessibilityState={{ disabled: !canGoPrevious }}
            disabled={!canGoPrevious}
            className={`h-11 w-11 items-center justify-center web:cursor-pointer ${canGoPrevious ? "opacity-100" : "opacity-30"}`}
            onPress={() => setVisibleMonth(createLocalDate(year, month - 1, 1))}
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

        {/* Keep the action visible when the day grid needs to scroll. */}
        <FlatList
          key={`${year}-${month}`}
          data={weeks}
          keyExtractor={(_week, index) => `${year}-${month}-${index}`}
          extraData={{ selectedDate, range }}
          initialNumToRender={Math.max(
            1,
            Math.ceil(
              (calendarHeight -
                CALENDAR_CHROME_HEIGHT -
                (isRange ? RANGE_HINT_HEIGHT : 0)) /
                DAY_ROW_HEIGHT,
            ),
          )}
          maxToRenderPerBatch={2}
          windowSize={3}
          getItemLayout={(_data, index) => ({
            length: DAY_ROW_HEIGHT,
            offset: index * DAY_ROW_HEIGHT,
            index,
          })}
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: week }) => (
            <View className="flex-row px-2" style={{ height: DAY_ROW_HEIGHT }}>
              {week.map((date, index) => {
                // Blank cells have no interaction and need no animation infrastructure.
                if (!date)
                  return (
                    <View
                      key={`empty-${index}`}
                      style={{ width: "14.285714%", height: DAY_ROW_HEIGHT }}
                    />
                  );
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
                  Boolean(date && range.startDate && range.endDate) &&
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
                // Disabled dates keep their appearance/accessibility, without mounting
                // per-button animation worklets that can never be used.
                if (isOutOfBounds)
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
                      style={{ width: "14.285714%", height: DAY_ROW_HEIGHT }}
                    >
                      {content}
                    </View>
                  );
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
          )}
        />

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
      </Animated.View>
    </View>
  );
}
