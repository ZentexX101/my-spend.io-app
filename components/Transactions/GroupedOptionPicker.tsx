import LoadingPulse from "@/components/ui/LoadingPulse";
// Show a lightweight skeleton shell before mounting the anchored option rows.
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import Svg, { Path } from "react-native-svg";
import {
  useCallback,
  useEffect,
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

const THUMB_TRACK_STYLE = { top: 0, bottom: 0, right: 1, width: 6 };

// Static artwork is computed once instead of mounting nested native placeholder Views.
function placeholderPath(showIcons: boolean) {
  const parts = ["M0 0h112v16H0Z"];
  for (let row = 0; row < 7; row++) {
    const y = 34 + row * 52;
    const x = showIcons ? 48 : 8;
    const width = row % 2 === 0 ? 168 : 118;
    parts.push(`M${x} ${y}h${width}v12H${x}Z`);
    if (showIcons)
      parts.push(`M8 ${y + 6}a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z`);
  }
  return parts.join("");
}
const PLACEHOLDERS = {
  icons: placeholderPath(true),
  text: placeholderPath(false),
};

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
      <LoadingPulse style={{ flex: 1 }}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 300 400"
          preserveAspectRatio="xMinYMin slice"
          accessible={false}
        >
          <Path
            d={showIcons ? PLACEHOLDERS.icons : PLACEHOLDERS.text}
            fill="#F0F5F4"
          />
        </Svg>
      </LoadingPulse>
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
}: GroupedOptionPickerProps<T>) {
  const [shellReady, setShellReady] = useState(false);
  const [measurements, setMeasurements] = useState({ viewport: 0, content: 0 });
  const closingRef = useRef(false);
  const offset = useSharedValue(0);
  // First list measurements reveal the rows after the lightweight shell has laid out.
  const revealed = measurements.viewport > 0 && measurements.content > 0;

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

  const renderItem = useCallback(
    (item: PickerRow<T>) => {
      if (item.kind === "heading") {
        return (
          <Text
            key={item.key}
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
          key={item.key}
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
  const canScroll =
    measurements.viewport > 0 && measurements.content > measurements.viewport;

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
          <View className="flex-1 py-4 pl-3 pr-6">
            <View
              className="flex-1"
              style={{ minHeight: 0 }}
              onLayout={(event) => {
                if (
                  closingRef.current ||
                  event.nativeEvent.layout.height <= 0 ||
                  shellReady
                )
                  return;
                setShellReady(true);
              }}
            >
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
                {shellReady && (
                  <Animated.ScrollView
                    style={{ flex: 1 }}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    bounces={false}
                    scrollEventThrottle={16}
                    onScroll={onScroll}
                    onLayout={(event) => {
                      const viewport = event.nativeEvent.layout.height;
                      setMeasurements((previous) =>
                        previous.viewport === viewport
                          ? previous
                          : { ...previous, viewport },
                      );
                    }}
                    onContentSizeChange={(_, content) => {
                      setMeasurements((previous) =>
                        previous.content === content
                          ? previous
                          : { ...previous, content },
                      );
                    }}
                  >
                    {rows.length === 0 ? (
                      <Text className="py-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                        No options available.
                      </Text>
                    ) : (
                      rows.map(renderItem)
                    )}
                  </Animated.ScrollView>
                )}

                {/* Mount the thumb with valid dimensions on the reveal commit.
                    Avoid initializing its animated style with a zero-height track. */}
                {revealed && canScroll && (
                  <View
                    pointerEvents="none"
                    className={`absolute bottom-0 top-0 w-2 rounded-full ${
                      canScroll ? "bg-inputField" : ""
                    }`}
                    style={{ right: -16 }}
                  >
                    <ScrollIndicator
                      contentHeight={measurements.content}
                      viewportHeight={measurements.viewport}
                      scrollOffset={0}
                      animatedScrollOffset={offset}
                      proportional={false}
                      thumbHeight={40}
                      trackStyle={THUMB_TRACK_STYLE}
                      measuredTrackHeight={measurements.viewport}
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
