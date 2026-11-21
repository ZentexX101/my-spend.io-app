// Shared UI-thread placeholder pulse; callers keep opaque covers outside this style.
import { useEffect } from "react";
import { AppState } from "react-native";
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

export default function useLoadingPulse(active = true) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    const update = () => {
      cancelAnimation(opacity);
      // Unknown initial native state can resolve through the change listener.
      const foreground = AppState.currentState === "active";
      if (!active || reduceMotion || !foreground) {
        opacity.value = 1;
        return;
      }
      opacity.value = 0.55;
      opacity.value = withRepeat(
        withTiming(1, {
          duration: 800,
          easing: Easing.inOut(Easing.quad),
          reduceMotion: ReduceMotion.System,
        }),
        -1,
        true,
        undefined,
        ReduceMotion.System,
      );
    };

    update();
    const subscription = AppState.addEventListener("change", update);
    return () => {
      subscription.remove();
      cancelAnimation(opacity);
    };
  }, [active, opacity, reduceMotion]);

  return useAnimatedStyle(() => ({ opacity: opacity.value }));
}
