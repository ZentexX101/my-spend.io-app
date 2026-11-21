// Animate placeholder artwork only; place opaque overlay backgrounds outside this view.
import useLoadingPulse from "@/hooks/useLoadingPulse";
import { useIsFocused } from "@react-navigation/native";
import type { ViewProps } from "react-native";
import Animated from "react-native-reanimated";

export default function LoadingPulse({
  active = true,
  style,
  ...props
}: ViewProps & { active?: boolean }) {
  const focused = useIsFocused();
  const pulseStyle = useLoadingPulse(active && focused);
  return <Animated.View {...props} style={[style, pulseStyle]} />;
}
