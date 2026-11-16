// Shared anchored selector with FlashList, skeleton preparation and UI-thread scrolling.
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { FlashList, type ListRenderItemInfo } from "@shopify/flash-list";
import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";

export interface NamedOption {
  id: string;
  name: string;
}

export interface OptionSection<T extends NamedOption> {
  key: string;
  title: string;
  data: T[];
  highlighted?: boolean;
}

interface GroupedOptionPickerProps<T extends NamedOption> {
  onTiming?: (stage: string) => void;
  label: string;
  sections: OptionSection<T>[];
  selectedName: string;
  anchor: LayoutRectangle;
  viewportHeight: number;
  maxHeight?: number;
  placement?: "auto" | "below";
  renderIcon?: (option: T) => ReactNode;
  footer?: ReactNode;
  onSelect: (option: T) => void;
  onClose: () => void;
}

type PickerRow<T extends NamedOption> =
  | {
      kind: "heading";
      key: string;
      title: string;
      highlighted: boolean;
    }
  | {
      kind: "option";
      key: string;
      option: T;
      highlighted: boolean;
    };

type Measurements = {
  viewport: number;
  content: number;
};

const LIST_STYLE = { flex: 1 };
const POSITION_OPTIONS = { disabled: true };
const THUMB_TRACK_STYLE = {
  top: 0,
  bottom: 0,
  right: 1,
  width: 6,
};

function rowKey<T extends NamedOption>(row: PickerRow<T>) {
  return row.key;
}

function rowType<T extends NamedOption>(row: PickerRow<T>) {
  if (row.kind === "heading") return "heading";
  return row.highlighted ? "highlighted-option" : "option";
}

function DropdownSkeleton({
  label,
  showIcons,
}: {
  label: string;
  showIcons: boolean;
}) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Preparing ${label}`}
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={StyleSheet.absoluteFillObject}
      className="overflow-hidden bg-white"
    >
      <View className="mb-3 h-4 w-28 rounded bg-inputField" />

      {Array.from({ length: 7 }, (_, index) => (
        <View
          key={index}
          className="mb-2 min-h-11 flex-row items-center gap-3 px-2"
        >
          {showIcons && <View className="h-7 w-7 rounded-full bg-inputField" />}

          <View
            className="h-3 rounded bg-inputField"
            style={{ width: index % 2 === 0 ? "60%" : "42%" }}
          />
        </View>
      ))}
    </View>
  );
}

export default function GroupedOptionPicker<T extends NamedOption>({
  label,
  sections,
  selectedName,
  anchor,
  viewportHeight,
  maxHeight = 314,
  placement = "auto",
  renderIcon,
  footer,
  onSelect,
  onClose,
  onTiming,
}: GroupedOptionPickerProps<T>) {
  // Keep the animated list component stable while preserving the caller's option type.
  const AnimatedList = useMemo(
    () => Animated.createAnimatedComponent(FlashList<PickerRow<T>>),
    [],
  );

  const [contentHeight, setContentHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const [listLoaded, setListLoaded] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [indicatorMeasurements, setIndicatorMeasurements] =
    useState<Measurements | null>(null);

  const closingRef = useRef(false);
  const offset = useSharedValue(0);
  const [shellLaidOut, setShellLaidOut] = useState(false);
  const [prepareList, setPrepareList] = useState(false);

  // Optional diagnostics only; readiness and scheduling stay unchanged.
  useLayoutEffect(() => {
    onTiming?.("dropdown first layout-effect commit");
  }, [onTiming]);

  useLayoutEffect(() => {
    if (prepareList) onTiming?.("list preparation layout-effect commit");
    if (revealed)
      onTiming?.("revealed layout-effect commit / skeleton removed");
  }, [prepareList, revealed, onTiming]);

  useEffect(() => {
    if (!revealed || !onTiming) return;
    onTiming?.("revealed passive effect");
    const frame = requestAnimationFrame(() =>
      onTiming?.("first JS frame after reveal"),
    );
    return () => cancelAnimationFrame(frame);
  }, [revealed, onTiming]);

  useEffect(() => {
    if (!shellLaidOut || prepareList) return;

    // Let the skeleton shell receive a frame before mounting FlashList.
    onTiming?.("preparation effect / frame 1 requested");
    let frame = requestAnimationFrame(() => {
      onTiming?.("preparation frame 1");
      frame = requestAnimationFrame(() => {
        if (closingRef.current) return;
        onTiming?.("preparation frame 2 / list update requested");

        startTransition(() => {
          setPrepareList(true);
        });
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [shellLaidOut, prepareList, onTiming]);

  const rows = useMemo<PickerRow<T>[]>(() => {
    const result: PickerRow<T>[] = [];

    for (const section of sections) {
      if (section.data.length === 0) continue;

      const highlighted = Boolean(section.highlighted);

      if (section.title) {
        result.push({
          kind: "heading",
          key: `${section.key}:heading`,
          title: section.title,
          highlighted,
        });
      }

      for (const option of section.data) {
        result.push({
          kind: "option",
          key: `${section.key}:option:${option.id}`,
          option,
          highlighted,
        });
      }
    }

    return result;
  }, [sections]);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    onClose();
  }, [onClose]);

  const select = useCallback(
    (option: T) => {
      if (closingRef.current) return;

      closingRef.current = true;
      onSelect(option);
      onClose();
    },
    [onSelect, onClose],
  );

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

  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });

  const reportListLoaded = useCallback(
    ({ elapsedTimeInMs }: { elapsedTimeInMs: number }) => {
      onTiming?.(
        `FlashList onLoad (internal elapsed ${Math.round(elapsedTimeInMs)} ms)`,
      );
      setListLoaded(true);
    },
    [onTiming],
  );

  const reportIndicatorReady = useCallback(() => {
    onTiming?.("scrollbar readiness callback");
    setIndicatorMeasurements((previous) =>
      previous?.viewport === listHeight && previous.content === contentHeight
        ? previous
        : {
            viewport: listHeight,
            content: contentHeight,
          },
    );
  }, [listHeight, contentHeight, onTiming]);

  useEffect(() => {
    if (revealed || closingRef.current) return;

    // Empty data has no list or scrollbar to prepare.
    if (rows.length === 0) {
      onTiming?.("empty list / reveal update requested");
      setRevealed(true);
      return;
    }

    if (
      !listLoaded ||
      listHeight <= 0 ||
      contentHeight <= 0 ||
      indicatorMeasurements?.viewport !== listHeight ||
      indicatorMeasurements.content !== contentHeight
    ) {
      return;
    }

    onTiming?.(
      "list + measurements + scrollbar ready / reveal update requested",
    );
    setRevealed(true);
  }, [
    revealed,
    rows.length,
    listLoaded,
    listHeight,
    contentHeight,
    indicatorMeasurements,
    onTiming,
  ]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<PickerRow<T>>) => {
      if (item.kind === "heading") {
        return (
          <Text
            accessibilityRole="header"
            className={`font-PlusJakartaSans-medium-500 text-xs text-primaryGray ${
              item.highlighted ? "mb-3" : "mb-2"
            }`}
          >
            {item.title}
          </Text>
        );
      }

      const selected = item.option.name === selectedName;

      return (
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={item.option.name}
          accessibilityState={{ selected }}
          onPress={() => select(item.option)}
          className={`min-h-11 flex-row items-center gap-3 rounded-md px-2 hover:bg-lightPrimaryGreen web:cursor-pointer ${
            item.highlighted ? "mb-3 py-2" : "mb-1 py-1"
          } ${item.highlighted || selected ? "bg-inputField" : "bg-white"}`}
        >
          {({ pressed }) => (
            <>
              {renderIcon?.(item.option)}

              <Text
                className={`flex-1 font-PlusJakartaSans-medium-500 text-xs ${
                  pressed ? "text-primaryGreen" : "text-primaryBlack"
                }`}
              >
                {item.option.name}
              </Text>
            </>
          )}
        </ScalePressable>
      );
    },
    [selectedName, select, renderIcon],
  );

  // Preserve the existing above/below placement inside the form viewport.
  const fieldTop = Math.min(Math.max(anchor.y, 0), viewportHeight);
  const fieldBottom = Math.min(
    Math.max(anchor.y + anchor.height, 0),
    viewportHeight,
  );
  const below = viewportHeight - fieldBottom;
  const openBelow =
    placement === "below" || below >= Math.min(maxHeight, fieldTop);
  const height = Math.max(0, Math.min(maxHeight, openBelow ? below : fieldTop));
  const top = openBelow ? fieldBottom : fieldTop - height;
  const canScroll = listHeight > 0 && contentHeight > listHeight;

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 20 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close ${label}`}
        style={StyleSheet.absoluteFillObject}
        onPress={close}
      />

      {height > 0 && (
        <View
          accessibilityViewIsModal
          className="absolute rounded-lg border border-inputFieldBorder bg-white"
          style={{
            top,
            left: anchor.x,
            width: anchor.width,
            height,
            boxShadow: "0px 10px 24px rgba(51,51,51,0.25)",
          }}
        >
          <View
            className="flex-1 py-4 pl-3 pr-6"
            onLayout={() => {
              onTiming?.("skeleton shell laid out");
              setShellLaidOut(true);
            }}
          >
            <View className="flex-1" style={{ minHeight: 0 }}>
              <View
                className="flex-1"
                style={{
                  minHeight: 0,
                  opacity: revealed ? 1 : 0,
                }}
                pointerEvents={revealed ? "auto" : "none"}
                accessibilityElementsHidden={!revealed}
                importantForAccessibility={
                  revealed ? "auto" : "no-hide-descendants"
                }
              >
                {rows.length === 0 ? (
                  <Text className="py-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    No options available.
                  </Text>
                ) : prepareList ? (
                  <AnimatedList
                    style={LIST_STYLE}
                    data={rows}
                    keyExtractor={rowKey}
                    getItemType={rowType}
                    renderItem={renderItem}
                    extraData={selectedName}
                    maintainVisibleContentPosition={POSITION_OPTIONS}
                    drawDistance={400}
                    onLoad={reportListLoaded}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    bounces={false}
                    scrollEventThrottle={16}
                    onScroll={onScroll}
                    onLayout={(event) => {
                      const nextHeight = event.nativeEvent.layout.height;
                      onTiming?.("list viewport layout callback");
                      setListHeight((previous) =>
                        previous === nextHeight ? previous : nextHeight,
                      );
                    }}
                    onContentSizeChange={(_, nextHeight) => {
                      onTiming?.("list content size callback");
                      setContentHeight((previous) =>
                        previous === nextHeight ? previous : nextHeight,
                      );
                    }}
                  />
                ) : null}

                {rows.length > 0 && (
                  <View
                    pointerEvents="none"
                    className={`absolute bottom-0 top-0 w-2 rounded-full ${
                      canScroll ? "bg-inputField" : ""
                    }`}
                    style={{ right: -16 }}
                  >
                    <ScrollIndicator
                      contentHeight={contentHeight}
                      viewportHeight={listHeight}
                      scrollOffset={0}
                      animatedScrollOffset={offset}
                      proportional={false}
                      thumbHeight={40}
                      trackStyle={THUMB_TRACK_STYLE}
                      onReady={reportIndicatorReady}
                    />
                  </View>
                )}
              </View>

              {!revealed && (
                <DropdownSkeleton
                  label={label}
                  showIcons={Boolean(renderIcon)}
                />
              )}
            </View>

            {/* Preserve custom actions outside the scrolling list. */}
            {footer && <View>{footer}</View>}
          </View>
        </View>
      )}
    </View>
  );
}
