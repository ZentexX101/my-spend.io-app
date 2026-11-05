// Displays a single-date or range calendar with Apply-to-confirm selection.
import ChevronLeft from "@/assets/icons/transactions/calendar-chevron-left.svg";
import ChevronRight from "@/assets/icons/transactions/calendar-chevron-right.svg";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  createLocalDate,
  formatDateOnly,
  parseDateOnly,
  toDateOnly,
} from "@/utils/date";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";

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
  maximumDate?: Date;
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
  const { anchor, viewportHeight, maximumDate = new Date(), onClose } = props;

  const maximumDateKey = toDateOnly(maximumDate);
  const isRange = props.mode === "range";

  const initialValue = isRange ? props.value.startDate : props.value;
  const savedDate = parseDateOnly(initialValue);

  const initialDate =
    savedDate && toDateOnly(savedDate) <= maximumDateKey
      ? savedDate
      : createLocalDate(
          maximumDate.getFullYear(),
          maximumDate.getMonth(),
          maximumDate.getDate(),
        );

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

  const cells = Array.from({ length: weekCount * 7 }, (_, index) => {
    const day = index - firstWeekday + 1;

    return day >= 1 && day <= daysInMonth
      ? createLocalDate(year, month, day)
      : null;
  });

  const nextMonth = createLocalDate(year, month + 1, 1);
  const canGoNext = toDateOnly(nextMonth) <= maximumDateKey;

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
          parseDateOnly(range.startDate) &&
          range.startDate <= maximumDateKey &&
          (!range.endDate ||
            (parseDateOnly(range.endDate) &&
              range.endDate >= range.startDate &&
              range.endDate <= maximumDateKey)),
        )
      : selectedDate <= maximumDateKey;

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

      <View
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
            className="h-11 w-11 items-center justify-center web:cursor-pointer"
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
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row flex-wrap px-2">
            {cells.map((date, index) => {
              const dateKey = date ? toDateOnly(date) : "";
              const isFuture = dateKey > maximumDateKey;
              const isEndpoint =
                Boolean(date) &&
                (isRange
                  ? dateKey === range.startDate || dateKey === range.endDate
                  : dateKey === selectedDate);
              const isBetween =
                isRange &&
                Boolean(date && range.startDate && range.endDate) &&
                dateKey > range.startDate &&
                dateKey < range.endDate;

              return (
                <ScalePressable
                  key={dateKey || `empty-${index}`}
                  wrapperStyle={{
                    width: "14.285714%",
                    height: DAY_ROW_HEIGHT,
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    date ? formatDateOnly(dateKey) : undefined
                  }
                  accessibilityState={{
                    selected: isEndpoint || isBetween,
                    disabled: !date || isFuture,
                  }}
                  accessible={Boolean(date)}
                  disabled={!date || isFuture}
                  className={`h-full w-full items-center justify-center ${
                    date ? "web:cursor-pointer" : ""
                  } ${isFuture ? "opacity-30" : "opacity-100"}`}
                  onPress={() => selectDate(dateKey)}
                >
                  {date && (
                    <View
                      className={`h-[34px] w-[34px] items-center justify-center rounded-full ${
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
                  )}
                </ScalePressable>
              );
            })}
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
    </View>
  );
}
