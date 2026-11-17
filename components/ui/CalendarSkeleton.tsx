// Draws the Calendar placeholders with a few SVG paths instead of nested cell Views.
// One UI-thread opacity driver animates the artwork; the white cover stays opaque.
import { useEffect, useId, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { ClipPath, Defs, Path, Rect } from "react-native-svg";

const ROW_HEIGHT = 44;
const FOOTER_HEIGHT = 68;
const HINT_HEIGHT = 28;
const COLORS = { placeholder: "#F0F5F4", divider: "#ECECEC" };

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
  },
});

function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  return `M${x + r},${y}H${x + width - r}A${r},${r} 0 0 1 ${x + width},${y + r}V${y + height - r}A${r},${r} 0 0 1 ${x + width - r},${y + height}H${x + r}A${r},${r} 0 0 1 ${x},${y + height - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
}

export default function CalendarSkeleton({
  weekCount,
  isRange,
  width,
  height,
}: {
  weekCount: number;
  isRange: boolean;
  width: number;
  height: number;
}) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  const clipId = `calendar-days-${useId().replace(/:/g, "")}`;
  const canvasWidth = Math.max(1, width);
  const canvasHeight = Math.max(1, height);

  useEffect(() => {
    opacity.value = reduceMotion
      ? 1
      : withRepeat(
          withTiming(0.6, {
            duration: 800,
            easing: Easing.inOut(Easing.quad),
            reduceMotion: ReduceMotion.System,
          }),
          -1,
          true,
        );
    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const artwork = useMemo(() => {
    const hint = isRange ? HINT_HEIGHT : 0;
    const weekdayTop = 57 + hint;
    const gridTop = weekdayTop + 32;
    const gridHeight = Math.max(0, canvasHeight - FOOTER_HEIGHT - gridTop);
    const columnWidth = Math.max(0, canvasWidth - 16) / 7;
    const chrome = [
      roundedRect(12, 22, 20, 20, 4),
      roundedRect((canvasWidth - 128) / 2, 24, 128, 16, 4),
      roundedRect(canvasWidth - 32, 22, 20, 20, 4),
      roundedRect(canvasWidth - 128, canvasHeight - 56, 120, 44, 4),
    ];
    if (isRange)
      chrome.push(roundedRect((canvasWidth - 112) / 2, 65, 112, 12, 4));
    for (let column = 0; column < 7; column++) {
      const center = 8 + columnWidth * (column + 0.5);
      chrome.push(roundedRect(center - 10, weekdayTop + 12, 20, 8, 4));
    }
    const days: string[] = [];
    for (let week = 0; week < weekCount; week++) {
      for (let column = 0; column < 7; column++) {
        const centerX = 8 + columnWidth * (column + 0.5);
        const centerY = gridTop + ROW_HEIGHT * (week + 0.5);
        days.push(roundedRect(centerX - 12, centerY - 12, 24, 24, 12));
      }
    }
    return {
      chrome: chrome.join(""),
      days: days.join(""),
      gridTop,
      gridHeight,
    };
  }, [canvasWidth, canvasHeight, weekCount, isRange]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing calendar"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={styles.cover}
    >
      <Animated.View style={[StyleSheet.absoluteFillObject, pulseStyle]}>
        <Svg
          accessible={false}
          width="100%"
          height="100%"
          viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
          preserveAspectRatio="none"
        >
          <Defs>
            <ClipPath id={clipId}>
              <Rect
                x={0}
                y={artwork.gridTop}
                width={canvasWidth}
                height={artwork.gridHeight}
              />
            </ClipPath>
          </Defs>
          <Path d={artwork.chrome} fill={COLORS.placeholder} />
          <Path
            d={`M12,56H${Math.max(12, canvasWidth - 12)}V57H12Z`}
            fill={COLORS.divider}
          />
          <Path
            d={artwork.days}
            fill={COLORS.placeholder}
            clipPath={`url(#${clipId})`}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}
