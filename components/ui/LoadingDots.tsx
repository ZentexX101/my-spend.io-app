// Website-style staggered dots with one UI-thread clock shared by all four dots.
import { useLoadingProgress } from "@/hooks/useLoadingPulse";
import { useIsFocused } from "@react-navigation/native";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";

function Dot({
  phase,
  index,
  color,
}: {
  phase: SharedValue<number>;
  index: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const time = phase.value - index * 0.1;
    const lift =
      time > 0 && time < 0.4 ? Math.sin((time / 0.4) * Math.PI) * 4 : 0;
    return { transform: [{ translateY: -lift }] };
  });
  return (
    <Animated.View
      style={[
        { width: 4, height: 4, borderRadius: 2, backgroundColor: color },
        style,
      ]}
    />
  );
}

export default function LoadingDots({
  label,
  color = "#003023",
  height = 24,
  active = true,
}: {
  label: string;
  color?: string;
  height?: number;
  active?: boolean;
}) {
  const focused = useIsFocused();
  const phase = useLoadingProgress(active && focused, 1000, false);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={{
        height,
        width: 32,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
      }}
    >
      {[0, 1, 2, 3].map((index) => (
        <Dot key={index} phase={phase} index={index} color={color} />
      ))}
    </View>
  );
}
