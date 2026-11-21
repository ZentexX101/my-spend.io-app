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

export function useLoadingProgress(
  active = true,
  duration = 800,
  reverse = true,
) {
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
      opacity.value = 0;
      opacity.value = withRepeat(
        withTiming(1, {
          duration,
          easing: Easing.inOut(Easing.quad),
          reduceMotion: ReduceMotion.System,
        }),
        -1,
        reverse,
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
  }, [active, duration, opacity, reduceMotion, reverse]);

  return opacity;
}

export default function useLoadingPulse(active = true) {
  const progress = useLoadingProgress(active);
  return useAnimatedStyle(() => ({ opacity: 0.55 + progress.value * 0.45 }));
}
