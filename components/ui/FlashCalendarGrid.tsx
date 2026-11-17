// Composes Flash Calendar's month data and day cells inside the existing picker.
// Keep props stable so revealing the skeleton does not re-render every date.
import { isDateKeyInBounds, formatDateOnly } from "@/utils/date";
import {
  Calendar,
  useCalendar,
  type CalendarDayMetadata,
  type CalendarItemDayProps,
} from "@marceloterreiro/flash-calendar";
import { memo, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
  type PressableProps,
} from "react-native";

const ROW_HEIGHT = 44;
const CIRCLE_SIZE = 34;
// Matches the existing primaryGreen / primaryBlack / lightPrimaryGreen tokens.
const COLORS = {
  green: "#00A46B",
  text: "#212121",
  light: "#EAFFF5",
  white: "#FFFFFF",
};
const styles = StyleSheet.create({
  row: { flexDirection: "row", height: ROW_HEIGHT },
  cell: { flex: 1, height: ROW_HEIGHT },
  disabledCell: {
    flex: 1,
    height: ROW_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.3,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});

// The text paints the circle while its full-size pressable keeps a 44px row target.
const DAY_THEME: CalendarItemDayProps["theme"] = {
  base: () => ({
    container: {
      backgroundColor: "transparent",
      padding: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    content: {
      fontFamily: "PlusJakartaSans-medium-500",
      fontSize: 14,
      width: CIRCLE_SIZE,
      height: CIRCLE_SIZE,
      lineHeight: CIRCLE_SIZE,
      textAlign: "center",
      borderRadius: CIRCLE_SIZE / 2,
      overflow: "hidden",
      color: COLORS.text,
      backgroundColor: "transparent",
    },
  }),
  idle: () => ({ container: { backgroundColor: "transparent" } }),
  today: () => ({ container: { backgroundColor: "transparent" } }),
  disabled: () => ({
    container: { opacity: 0.3, backgroundColor: "transparent" },
  }),
  active: ({ isStartOfRange, isEndOfRange }) => ({
    container: { backgroundColor: "transparent" },
    content: {
      backgroundColor:
        isStartOfRange || isEndOfRange ? COLORS.green : COLORS.light,
      color: isStartOfRange || isEndOfRange ? COLORS.white : COLORS.green,
    },
  }),
};

const formatDay = (date: Date) => String(date.getDate());
// This grid reuses the picker's own header and weekday labels.
const omitLabel = () => "";

const FlashDay = memo(function FlashDay({
  metadata,
  onSelect,
}: {
  metadata: CalendarDayMetadata;
  onSelect: (date: string) => void;
}) {
  const selected = metadata.state === "active";
  const DayPressable = useCallback(
    (
      props: Pick<PressableProps, "children" | "style" | "disabled"> & {
        onPress: () => void;
      },
    ) => (
      // Temporary A/B test: identical cell hierarchy/size, no per-day worklets.
      <View style={styles.cell}>
        <Pressable
          {...props}
          style={(state) => [
            typeof props.style === "function"
              ? props.style(state)
              : props.style,
            { opacity: state.pressed && !props.disabled ? 0.65 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={formatDateOnly(metadata.id)}
          accessibilityState={{ disabled: metadata.isDisabled, selected }}
        />
      </View>
    ),
    [metadata.id, metadata.isDisabled, selected],
  );

  return (
    <Calendar.Item.Day
      metadata={metadata}
      height={ROW_HEIGHT}
      onPress={onSelect}
      theme={DAY_THEME}
      CalendarPressableComponent={DayPressable}
    >
      {metadata.displayLabel}
    </Calendar.Item.Day>
  );
});

interface FlashCalendarGridProps {
  monthId: string;
  minimumDateKey: string;
  maximumDateKey: string;
  selectedDate: string;
  isRange: boolean;
  startDate: string;
  endDate: string;
  onSelect: (date: string) => void;
  onLayout: (event: LayoutChangeEvent) => void;
}

const FlashCalendarGridContent = memo(function FlashCalendarGrid({
  monthId,
  minimumDateKey,
  maximumDateKey,
  selectedDate,
  isRange,
  startDate,
  endDate,
  onSelect,
  onLayout,
}: FlashCalendarGridProps) {
  const parameters = useMemo(
    () => ({
      calendarMonthId: monthId,
      calendarMinDateId: minimumDateKey,
      calendarMaxDateId: maximumDateKey,
      calendarFirstDayOfWeek: "sunday" as const,
      calendarActiveDateRanges: isRange
        ? startDate
          ? [{ startId: startDate, endId: endDate || startDate }]
          : []
        : [{ startId: selectedDate, endId: selectedDate }],
      getCalendarDayFormat: formatDay,
      getCalendarMonthFormat: omitLabel,
      getCalendarWeekDayFormat: omitLabel,
    }),
    [
      monthId,
      minimumDateKey,
      maximumDateKey,
      selectedDate,
      isRange,
      startDate,
      endDate,
    ],
  );
  const { weeksList } = useCalendar(parameters);

  return (
    <View onLayout={onLayout} className="px-2">
      {weeksList.map((week, index) => (
        <View key={`${monthId}-${index}`} style={styles.row}>
          {week.map((day) => {
            if (day.isDifferentMonth) {
              return <Calendar.Item.Empty key={day.id} height={ROW_HEIGHT} />;
            }
            // Bounds take priority even when a previously saved range is invalid.
            const enabled = isDateKeyInBounds(
              day.id,
              minimumDateKey,
              maximumDateKey,
            );
            if (!enabled) {
              const selected = day.state === "active";
              const endpoint = day.isStartOfRange || day.isEndOfRange;
              return (
                <View
                  key={day.id}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={formatDateOnly(day.id)}
                  accessibilityState={{ disabled: true, selected }}
                  style={styles.disabledCell}
                >
                  <View
                    style={[
                      styles.circle,
                      {
                        backgroundColor: selected
                          ? endpoint
                            ? COLORS.green
                            : COLORS.light
                          : "transparent",
                      },
                    ]}
                  >
                    <Text
                      className="font-PlusJakartaSans-medium-500 text-sm"
                      style={{
                        color: selected
                          ? endpoint
                            ? COLORS.white
                            : COLORS.green
                          : COLORS.text,
                      }}
                    >
                      {day.displayLabel}
                    </Text>
                  </View>
                </View>
              );
            }
            return <FlashDay key={day.id} metadata={day} onSelect={onSelect} />;
          })}
        </View>
      ))}
    </View>
  );
});

export default FlashCalendarGridContent;
