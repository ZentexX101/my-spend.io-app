import ChevronLeft from "@/assets/icons/transactions/calendar-chevron-left.svg";
import ChevronRight from "@/assets/icons/transactions/calendar-chevron-right.svg";
import {
  calendarMonthAllowed,
  calendarMonthInYear,
  calendarYearAllowed,
} from "@/utils/calendarNavigation";
import { createLocalDate } from "@/utils/date";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

export type CalendarView = "dates" | "months" | "years";
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function CalendarMonthNavigator({
  month,
  view,
  minimum,
  maximum,
  onNavigate,
  onViewChange,
}: {
  month: Date;
  view: CalendarView;
  minimum: string;
  maximum: string;
  onNavigate: (month: Date) => void;
  onViewChange: (view: CalendarView) => void;
}) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const [yearStart, setYearStart] = useState(Math.floor(year / 12) * 12);
  useEffect(() => {
    if (view === "years") setYearStart(Math.floor(year / 12) * 12);
  }, [view, year]);

  const canMove = (direction: number) => {
    if (view === "years") {
      const start = yearStart + direction * 12;
      return Array.from({ length: 12 }, (_, i) => start + i).some((value) =>
        calendarYearAllowed(value, minimum, maximum),
      );
    }
    if (view === "months")
      return calendarYearAllowed(year + direction, minimum, maximum);
    const target = createLocalDate(year, monthIndex + direction, 1);
    return calendarMonthAllowed(
      target.getFullYear(),
      target.getMonth(),
      minimum,
      maximum,
    );
  };
  const move = (direction: number) => {
    if (!canMove(direction)) return;
    if (view === "years") setYearStart((start) => start + direction * 12);
    else if (view === "months")
      onNavigate(
        calendarMonthInYear(year + direction, monthIndex, minimum, maximum),
      );
    else onNavigate(createLocalDate(year, monthIndex + direction, 1));
  };

  const arrow = (direction: -1 | 1) => {
    const enabled = canMove(direction);
    return (
      <Pressable
        key={direction}
        accessibilityRole="button"
        accessibilityLabel={`${direction < 0 ? "Previous" : "Next"} ${view === "years" ? "year group" : view === "months" ? "year" : "month"}`}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={() => move(direction)}
        className={`h-11 w-11 items-center justify-center ${enabled ? "opacity-100" : "opacity-30"}`}
      >
        {direction < 0 ? <ChevronLeft /> : <ChevronRight />}
      </Pressable>
    );
  };

  return (
    <>
      <View className="h-12 flex-row items-center gap-1 px-2">
        {arrow(-1)}
        {view === "years" ? (
          <Text
            accessibilityRole="header"
            className="flex-1 text-center font-PlusJakartaSans-SemiBold text-base text-primaryGreen"
          >
            {yearStart}–{Math.min(9999, yearStart + 11)}
          </Text>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose month"
              accessibilityState={{ expanded: view === "months" }}
              onPress={() =>
                onViewChange(view === "months" ? "dates" : "months")
              }
              className="min-h-11 min-w-0 flex-1 items-center justify-center rounded bg-inputField px-1"
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                className="font-PlusJakartaSans-SemiBold text-sm text-primaryGreen"
              >
                {view === "months" ? "Month" : MONTHS[monthIndex]} ▾
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose year"
              onPress={() => onViewChange("years")}
              className="min-h-11 justify-center rounded bg-inputField px-2"
            >
              <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryGreen">
                {year} ▾
              </Text>
            </Pressable>
          </>
        )}
        {arrow(1)}
      </View>
      {view !== "dates" && (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-3 pt-3"
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row flex-wrap">
            {Array.from({ length: 12 }, (_, index) => {
              const value = view === "years" ? yearStart + index : index;
              const disabled =
                view === "years"
                  ? !calendarYearAllowed(value, minimum, maximum)
                  : !calendarMonthAllowed(year, value, minimum, maximum);
              const selected =
                view === "years" ? value === year : value === monthIndex;
              const label =
                view === "years" ? String(value) : MONTHS[index].slice(0, 3);
              return (
                <View
                  key={value}
                  style={{ width: "33.333333%" }}
                  className="p-1"
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      view === "years"
                        ? `Year ${value}`
                        : `${MONTHS[index]} ${year}`
                    }
                    accessibilityState={{ selected, disabled }}
                    disabled={disabled}
                    pressRetentionOffset={0}
                    onPress={() => {
                      if (disabled) return;
                      onNavigate(
                        view === "years"
                          ? calendarMonthInYear(
                              value,
                              monthIndex,
                              minimum,
                              maximum,
                            )
                          : createLocalDate(year, value, 1),
                      );
                      onViewChange(view === "years" ? "months" : "dates");
                    }}
                  >
                    {({ pressed }) => (
                      <View
                        className={`min-h-11 items-center justify-center rounded-md px-1 ${selected || pressed ? "bg-primaryGreen" : "bg-inputField"} ${disabled ? "opacity-30" : ""}`}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          className={`font-PlusJakartaSans-medium-500 text-sm ${selected || pressed ? "text-white" : "text-primaryBlack"}`}
                        >
                          {label}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </>
  );
}
