// Keeps report labels and underline synchronized with horizontal page movement.
import ScalePressable from "@/components/ui/ScalePressable";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

export const REPORT_TABS = [
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
  { value: "product", label: "Product" },
  { value: "subscription", label: "Subscription" },
] as const;

export type ReportType = (typeof REPORT_TABS)[number]["value"];

function ReportLabel({
  label,
  index,
  progress,
}: {
  label: string;
  index: number;
  progress: SharedValue<number>;
}) {
  const activeStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(progress.value - index)),
  }));

  return (
    <View pointerEvents="none" accessible={false}>
      <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryGray">
        {label}
      </Text>
      <Animated.View
        className="absolute inset-0"
        style={activeStyle}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryGreen">
          {label}
        </Text>
      </Animated.View>
    </View>
  );
}

export default function ReportTabs({
  selectedIndex,
  progress,
  onSelect,
  viewportWidth,
  disabled = false,
}: {
  selectedIndex: number;
  progress: SharedValue<number>;
  onSelect: (index: number) => void;
  viewportWidth: number;
  disabled?: boolean;
}) {
  const { fontScale } = useWindowDimensions();
  const scrollRef = useAnimatedRef<ScrollView>();
  const viewport = useSharedValue(viewportWidth);
  const tabWidth = useSharedValue(
    Math.max(viewportWidth / REPORT_TABS.length, 100 * fontScale),
  );

  const indicatorStyle = useAnimatedStyle(() => ({
    width: tabWidth.value,
    transform: [
      {
        translateX: Math.max(0, Math.min(3, progress.value)) * tabWidth.value,
      },
    ],
  }));

  useAnimatedReaction(
    () => ({
      position: progress.value,
      width: tabWidth.value,
      viewport: viewport.value,
    }),
    ({ position, width, viewport: visibleWidth }) => {
      if (visibleWidth <= 0) return;

      const maximum = Math.max(0, width * REPORT_TABS.length - visibleWidth);
      const centered = (position + 0.5) * width - visibleWidth / 2;

      scrollTo(scrollRef, Math.max(0, Math.min(maximum, centered)), 0, false);
    },
  );

  return (
    <View className="border-b border-inputFieldBorder bg-white">
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        bounces={false}
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          viewport.value = width;
          tabWidth.value = Math.max(
            width / REPORT_TABS.length,
            100 * fontScale,
          );
        }}
      >
        <View className="relative flex-row">
          {REPORT_TABS.map((tab, index) => (
            <ReportTabButton
              key={tab.value}
              label={tab.label}
              index={index}
              selected={selectedIndex === index}
              disabled={disabled}
              progress={progress}
              width={tabWidth}
              onPress={() => onSelect(index)}
            />
          ))}

          <Animated.View
            pointerEvents="none"
            className="absolute bottom-0 left-0 h-0.5 bg-primaryGreen"
            style={indicatorStyle}
          />
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function ReportTabButton({
  label,
  index,
  selected,
  disabled,
  progress,
  width,
  onPress,
}: {
  label: string;
  index: number;
  selected: boolean;
  disabled: boolean;
  progress: SharedValue<number>;
  width: SharedValue<number>;
  onPress: () => void;
}) {
  const widthStyle = useAnimatedStyle(() => ({
    width: width.value,
  }));

  return (
    <Animated.View style={widthStyle}>
      <ScalePressable
        accessibilityRole="tab"
        accessibilityLabel={`Show ${label} report`}
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        className="min-h-12 items-center justify-center px-2 py-3 web:cursor-pointer"
        onPress={onPress}
      >
        <ReportLabel label={label} index={index} progress={progress} />
      </ScalePressable>
    </Animated.View>
  );
}
