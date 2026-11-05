// Lightweight cross-platform time wheels; edits remain local until Apply is pressed.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  fromTimeWheelValue,
  getWheelIndex,
  toTimeWheelValue,
} from "@/utils/time";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Pressable,
  FlatList,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";

const HOURS = Array.from({ length: 12 }, (_, index) =>
  String(index + 1).padStart(2, "0"),
);
const MINUTES = Array.from({ length: 60 }, (_, index) =>
  String(index).padStart(2, "0"),
);
const PERIODS = ["AM", "PM"];
const MIN_ROW_HEIGHT = 44;
const PICKER_CHROME_HEIGHT = 144;
const EDGE_GAP = 8;

interface WheelColumnProps {
  label: string;
  options: string[];
  index: number;
  rowHeight: number;
  visibleRows: number;
  onChange: (index: number) => void;
}

const WheelColumn = memo(function WheelColumn({
  label,
  options,
  index,
  rowHeight,
  visibleRows,
  onChange,
}: WheelColumnProps) {
  const scrollRef = useRef<FlatList<string>>(null);
  const initialIndex = useRef(index);
  const [isReady, setIsReady] = useState(false);
  const readyRef = useRef(false);
  const layoutReady = useRef(false);
  const contentReady = useRef(false);
  const nativeOffset = useRef(0);
  const queuedSelection = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const edgeRows = (visibleRows - 1) / 2;
  const padding = rowHeight * edgeRows;
  const initialOffset = initialIndex.current * rowHeight;
  // Real spacer rows keep getItemLayout exact while centring the first/last value.
  const data = useMemo(
    () => [
      ...Array<string>(edgeRows).fill(""),
      ...options,
      ...Array<string>(edgeRows).fill(""),
    ],
    [edgeRows, options],
  );

  const revealInitialRows = () => {
    if (
      !readyRef.current &&
      layoutReady.current &&
      contentReady.current &&
      Math.abs(nativeOffset.current - initialOffset) <= 1
    ) {
      readyRef.current = true;
      setIsReady(true);
      const queued = queuedSelection.current;
      queuedSelection.current = null;
      if (queued !== null) select(queued);
    }
  };

  const select = (next: number) => {
    const bounded = Math.max(0, Math.min(options.length - 1, next));
    // Preserve an early screen-reader adjustment until native positioning ends.
    if (!readyRef.current) {
      queuedSelection.current = bounded;
      return;
    }
    onChange(bounded);
    scrollRef.current?.scrollToOffset({
      offset: bounded * rowHeight,
      animated: !reduceMotion,
    });
  };

  return (
    <View className="min-w-0 flex-1">
      <Text className="mb-1 text-center font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
        {label}
      </Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityHint="Swipe up or down to change the selected value"
        accessibilityValue={{
          min: 0,
          max: options.length - 1,
          now: index,
          text: options[index],
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === "increment") select(index + 1);
          if (nativeEvent.actionName === "decrement") select(index - 1);
        }}
        style={{ height: rowHeight * visibleRows }}
      >
        {/* Fixed selection band; the numbers themselves move underneath it. */}
        <View
          pointerEvents="none"
          className="absolute left-0 right-0 rounded-md bg-lightPrimaryGreen"
          style={{ top: padding, height: rowHeight }}
        />
        <FlatList
          ref={scrollRef}
          style={{ opacity: isReady ? 1 : 0 }}
          pointerEvents={isReady ? "auto" : "none"}
          data={data}
          keyExtractor={(item, itemIndex) => item || `spacer-${itemIndex}`}
          extraData={index}
          initialScrollIndex={initialIndex.current}
          initialNumToRender={7}
          maxToRenderPerBatch={7}
          windowSize={5}
          getItemLayout={(_data, itemIndex) => ({
            length: rowHeight,
            offset: itemIndex * rowHeight,
            index: itemIndex,
          })}
          nestedScrollEnabled
          onLayout={() => {
            layoutReady.current = true;
            revealInitialRows();
          }}
          onContentSizeChange={() => {
            contentReady.current = true;
            revealInitialRows();
          }}
          showsVerticalScrollIndicator={false}
          snapToInterval={rowHeight}
          decelerationRate="fast"
          bounces={false}
          overScrollMode="never"
          scrollEventThrottle={16}
          onScroll={({ nativeEvent }) => {
            nativeOffset.current = nativeEvent.contentOffset.y;
            // Initial positioning is not a user selection. In particular, an
            // initial offset of zero must not replace a saved minute such as 45.
            if (!readyRef.current) {
              revealInitialRows();
              return;
            }
            onChange(
              getWheelIndex(
                nativeEvent.contentOffset.y,
                rowHeight,
                options.length,
              ),
            );
          }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          renderItem={({ item: option, index: itemIndex }) =>
            option ? (
              <ScalePressable
                accessible={false}
                wrapperStyle={{ height: rowHeight }}
                className="h-full items-center justify-center web:cursor-pointer"
                onPress={() => select(itemIndex - edgeRows)}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  className={`font-PlusJakartaSans-SemiBold text-lg ${index === itemIndex - edgeRows ? "text-primaryGreen" : "text-primaryGray"}`}
                >
                  {option}
                </Text>
              </ScalePressable>
            ) : (
              <View style={{ height: rowHeight }} />
            )
          }
        />
        {!isReady && (
          // Saved values paint with the card, while native layout positions the
          // virtual list behind them. Reveal only at the identical saved offset.
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="absolute inset-0"
          >
            {Array.from({ length: visibleRows }, (_, row) => {
              const optionIndex = initialIndex.current + row - edgeRows;
              return (
                <View
                  key={row}
                  style={{ height: rowHeight }}
                  className="items-center justify-center"
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    className={`font-PlusJakartaSans-SemiBold text-lg ${row === edgeRows ? "text-primaryGreen" : "text-primaryGray"}`}
                  >
                    {options[optionIndex] ?? ""}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
});

interface TimeWheelPickerProps {
  value: string;
  viewportHeight: number;
  onApply: (value: string) => void;
  onClose: () => void;
}

export default function TimeWheelPicker({
  value,
  viewportHeight,
  onApply,
  onClose,
}: TimeWheelPickerProps) {
  const [selection, setSelection] = useState(() => toTimeWheelValue(value));
  // Native scroll emits many events per row; unchanged indices should not rerender.
  const changeHour = useCallback((index: number) => {
    setSelection((current) =>
      current.hour === index + 1 ? current : { ...current, hour: index + 1 },
    );
  }, []);
  const changeMinute = useCallback((minute: number) => {
    setSelection((current) =>
      current.minute === minute ? current : { ...current, minute },
    );
  }, []);
  const changePeriod = useCallback((index: number) => {
    const period = index === 1 ? "PM" : "AM";
    setSelection((current) =>
      current.period === period ? current : { ...current, period },
    );
  }, []);
  const { fontScale } = useWindowDimensions();
  const rowHeight = Math.max(MIN_ROW_HEIGHT, Math.ceil(28 * fontScale));
  // Compact screens show one selected row; scrolling still exposes every value.
  const visibleRows =
    viewportHeight >= PICKER_CHROME_HEIGHT + rowHeight * 3 + EDGE_GAP * 2
      ? 3
      : 1;
  const height = Math.max(
    0,
    Math.min(
      viewportHeight - EDGE_GAP * 2,
      PICKER_CHROME_HEIGHT + rowHeight * visibleRows,
    ),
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

  return (
    <View className="absolute inset-0 z-30">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancel time selection"
        onPress={onClose}
        className="absolute inset-0 bg-primaryBlack/20"
      />
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        className="absolute left-3 right-3 rounded-2xl border border-inputFieldBorder bg-white"
        style={{ top: (viewportHeight - height) / 2, height }}
      >
        <Text
          accessibilityRole="header"
          className="px-3 py-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
        >
          Alert Time
        </Text>
        <View className="flex-1 flex-row items-center gap-2 px-3">
          <WheelColumn
            label="Hour"
            options={HOURS}
            index={selection.hour - 1}
            rowHeight={rowHeight}
            visibleRows={visibleRows}
            onChange={changeHour}
          />
          <WheelColumn
            label="Minute"
            options={MINUTES}
            index={selection.minute}
            rowHeight={rowHeight}
            visibleRows={visibleRows}
            onChange={changeMinute}
          />
          <WheelColumn
            label="AM/PM"
            options={PERIODS}
            index={selection.period === "PM" ? 1 : 0}
            rowHeight={rowHeight}
            visibleRows={visibleRows}
            onChange={changePeriod}
          />
        </View>
        <View className="flex-row gap-3 p-3">
          <View className="flex-1">
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="Cancel"
              onPressFunc={onClose}
            />
          </View>
          <View className="flex-1">
            <CommonButton
              size="compact"
              buttonText="Apply"
              onPressFunc={() => {
                onApply(fromTimeWheelValue(selection));
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
