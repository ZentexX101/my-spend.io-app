// A pointer-transparent footer: visible affordance, never another gesture owner.
import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import {
  chartScrollThumb,
  type ChartScrollMetrics,
} from "@/utils/chartScrollCue";

export default function ReportChartScrollCue({
  metrics,
  scrollable,
  ready,
  monthly,
  atLatest,
}: {
  metrics: SharedValue<ChartScrollMetrics>;
  scrollable: boolean;
  ready: boolean;
  monthly: boolean;
  atLatest: boolean;
}) {
  const track = useSharedValue(0);
  const thumbStyle = useAnimatedStyle(() => {
    const thumb = chartScrollThumb(track.value, metrics.value);
    return {
      width: thumb.width,
      opacity: thumb.visible ? 1 : 0,
      transform: [{ translateX: thumb.translateX }],
    };
  });
  const show = ready && scrollable;
  // Reserve the same footer footprint across readiness, data and range changes.
  return (
    <View
      pointerEvents="none"
      className="mt-2 min-h-[56px] gap-2"
      accessibilityElementsHidden={!ready}
      importantForAccessibility={ready ? "auto" : "no-hide-descendants"}
    >
      <View
        style={{ opacity: show ? 1 : 0 }}
        accessibilityElementsHidden={!show}
        importantForAccessibility={show ? "auto" : "no-hide-descendants"}
        className="gap-2"
      >
        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onLayout={(event) => {
            track.value = event.nativeEvent.layout.width;
          }}
          className="h-1 overflow-hidden rounded-full bg-inputField"
        >
          <Animated.View
            className="h-full rounded-full bg-primaryGreen"
            style={thumbStyle}
          />
        </View>
        <View className="flex-row items-center justify-center gap-1.5">
          <Ionicons
            name="swap-horizontal"
            size={16}
            color="#00A46B"
            accessible={false}
          />
          <Text
            accessibilityLabel={`Swipe chart for more ${monthly ? "months" : "dates"}.${atLatest ? " Showing latest periods." : ""}`}
            className="font-PlusJakartaSans-SemiBold text-xs text-primaryGreen"
          >
            Swipe chart
          </Text>
        </View>
      </View>
      <Text
        style={{ opacity: ready ? 1 : 0 }}
        className="text-center font-PlusJakartaSans-Regular text-[11px] text-primaryGray"
      >
        {monthly ? "Tap a month for details" : "Tap a date for details"}
      </Text>
    </View>
  );
}
