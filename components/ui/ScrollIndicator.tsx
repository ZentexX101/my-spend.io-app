// Shared vertical indicator with optional readiness reporting for popup handoffs.
import { useEffect, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";

interface ScrollIndicatorProps {
  contentHeight: number;
  viewportHeight: number;
  scrollOffset: number;
  animatedScrollOffset?: SharedValue<number>;
  thumbHeight?: number;
  proportional?: boolean;
  trackStyle?: StyleProp<ViewStyle>;
  onReady?: () => void;
  // When the caller already measured the exact track, avoid a second layout pass.
  measuredTrackHeight?: number;
}

export default function ScrollIndicator({
  contentHeight,
  viewportHeight,
  scrollOffset,
  animatedScrollOffset,
  thumbHeight = 40,
  proportional = false,
  trackStyle,
  onReady,
  measuredTrackHeight,
}: ScrollIndicatorProps) {
  const [layoutTrackHeight, setTrackHeight] = useState(0);
  const trackHeight = measuredTrackHeight ?? layoutTrackHeight;
  const needsIndicator = contentHeight > viewportHeight;

  const thumbStyle = useAnimatedStyle(() => {
    const maximumOffset = Math.max(1, contentHeight - viewportHeight);
    const progress = Math.min(
      1,
      Math.max(
        0,
        (animatedScrollOffset?.value ?? scrollOffset) / maximumOffset,
      ),
    );

    const requestedHeight = proportional
      ? Math.max(
          thumbHeight,
          trackHeight * (viewportHeight / Math.max(1, contentHeight)),
        )
      : thumbHeight;

    const height = Math.min(Math.max(requestedHeight, 0), trackHeight);

    return {
      height,
      transform: [
        {
          translateY: progress * Math.max(0, trackHeight - height),
        },
      ],
    };
  });

  useEffect(() => {
    if (
      !onReady ||
      viewportHeight <= 0 ||
      contentHeight <= 0 ||
      (needsIndicator && trackHeight <= 0)
    ) {
      return;
    }

    // Allow the prepared thumb to receive a frame before revealing its popup.
    const frame = requestAnimationFrame(onReady);
    return () => cancelAnimationFrame(frame);
  }, [onReady, viewportHeight, contentHeight, needsIndicator, trackHeight]);

  if (viewportHeight <= 0 || !needsIndicator) return null;

  return (
    <View
      pointerEvents="none"
      className="absolute overflow-hidden"
      onLayout={(event) => {
        const height = event.nativeEvent.layout.height;
        if (measuredTrackHeight === undefined) {
          setTrackHeight((previous) =>
            previous === height ? previous : height,
          );
        }
      }}
      style={[
        {
          top: 4,
          bottom: 4,
          right: 0,
          width: 3,
          borderRadius: 6,
        },
        trackStyle,
      ]}
    >
      {trackHeight > 0 && (
        <Animated.View
          className="absolute left-0 right-0 rounded-full bg-primaryGreen"
          style={thumbStyle}
        />
      )}
    </View>
  );
}
