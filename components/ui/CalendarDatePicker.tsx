// Shows an anchored calendar with a temporary selection.
// Only Apply commits the selected date to the parent form.
import ChevronLeft from "@/assets/icons/transactions/calendar-chevron-left.svg";
import ChevronRight from "@/assets/icons/transactions/calendar-chevron-right.svg";
import CommonButton from "@/components/CommonButton";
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
const DAY_ROW_HEIGHT = 42;

// Header, weekday labels, divider, padding, and fixed action area.
const CALENDAR_CHROME_HEIGHT = 157;

interface CalendarDatePickerProps {
  anchor: LayoutRectangle;
  viewportHeight: number;
  value: string;
  maximumDate?: Date;
  onApply: (value: string) => void;
  onClose: () => void;
}

export default function CalendarDatePicker({
  anchor,
  viewportHeight,
  value,
  maximumDate = new Date(),
  onApply,
  onClose,
}: CalendarDatePickerProps) {
  const maximumDateKey = toDateOnly(maximumDate);
  const savedDate = parseDateOnly(value);
  const initialDate =
    savedDate && toDateOnly(savedDate) <= maximumDateKey
      ? savedDate
      : createLocalDate(
          maximumDate.getFullYear(),
          maximumDate.getMonth(),
          maximumDate.getDate(),
        );

  const [selectedDate, setSelectedDate] = useState(initialDate);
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
  const selectedDateKey = toDateOnly(selectedDate);

  const cells = Array.from({ length: weekCount * 7 }, (_, index) => {
    const day = index - firstWeekday + 1;

    return day >= 1 && day <= daysInMonth
      ? createLocalDate(year, month, day)
      : null;
  });

  const nextMonth = createLocalDate(year, month + 1, 1);
  const canGoNext = toDateOnly(nextMonth) <= maximumDateKey;

  const preferredHeight = CALENDAR_CHROME_HEIGHT + weekCount * DAY_ROW_HEIGHT;

  const fieldTop = Math.min(Math.max(anchor.y, 0), viewportHeight);
  const fieldBottom = Math.min(
    Math.max(anchor.y + anchor.height, 0),
    viewportHeight,
  );

  const spaceBelow = viewportHeight - fieldBottom;
  const spaceAbove = fieldTop;

  // Prefer below the field, but keep the calendar inside the form viewport.
  const openBelow = spaceBelow >= Math.min(preferredHeight, spaceAbove);

  const calendarHeight = Math.min(
    preferredHeight,
    openBelow ? spaceBelow : spaceAbove,
  );

  const calendarTop = openBelow ? fieldBottom : fieldTop - calendarHeight;

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 20 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close date picker without applying"
        style={StyleSheet.absoluteFillObject}
        onPress={onClose}
      />

      <View
        className="absolute rounded-xl border border-inputFieldBorder bg-white pt-2 shadow-xl shadow-primaryBlack/25"
        style={{
          top: calendarTop,
          left: anchor.x,
          width: anchor.width,
          height: calendarHeight,
        }}
      >
        <View className="h-12 flex-row items-center px-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            className="h-11 w-11 items-center justify-center"
            onPress={() => {
              setVisibleMonth(createLocalDate(year, month - 1, 1));
            }}
          >
            <ChevronLeft />
          </Pressable>

          <Text
            className="flex-1 text-center font-PlusJakartaSans-SemiBold text-base text-primaryGreen"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {visibleMonth.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            accessibilityState={{ disabled: !canGoNext }}
            disabled={!canGoNext}
            className={`h-11 w-11 items-center justify-center ${
              canGoNext ? "opacity-100" : "opacity-30"
            }`}
            onPress={() => setVisibleMonth(nextMonth)}
          >
            <ChevronRight />
          </Pressable>
        </View>

        <View className="mx-3 border-b border-inputFieldBorder" />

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

        {/* Only the day grid scrolls when the available height is limited. */}
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row flex-wrap px-2">
            {cells.map((date, index) => {
              const dateKey = date ? toDateOnly(date) : "";
              const isSelected = dateKey === selectedDateKey;
              const isFuture = dateKey > maximumDateKey;

              return (
                <View
                  key={dateKey || `empty-${index}`}
                  className="items-center justify-center"
                  style={{
                    width: "14.285714%",
                    height: DAY_ROW_HEIGHT,
                  }}
                >
                  {date && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={formatDateOnly(dateKey)}
                      accessibilityState={{
                        selected: isSelected,
                        disabled: isFuture,
                      }}
                      disabled={isFuture}
                      hitSlop={4}
                      className={`h-[34px] w-[34px] items-center justify-center rounded-full ${
                        isSelected ? "bg-primaryGreen" : ""
                      } ${isFuture ? "opacity-30" : "opacity-100"}`}
                      onPress={() => setSelectedDate(date)}
                    >
                      <Text
                        className={`font-PlusJakartaSans-medium-500 text-sm ${
                          isSelected ? "text-white" : "text-primaryBlack"
                        }`}
                      >
                        {date.getDate()}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>

        <View className="items-end px-2 pb-3 pt-3">
          <View className="w-[120px]">
            <CommonButton
              size="compact"
              buttonText="Apply"
              condition={selectedDateKey > maximumDateKey}
              onPressFunc={() => {
                onApply(selectedDateKey);
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
