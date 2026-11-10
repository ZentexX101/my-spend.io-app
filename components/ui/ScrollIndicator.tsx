// Displays a reusable vertical scroll indicator for a scrollable list.
// The parent owns scrolling and supplies the list measurements.
import { useState } from "react";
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
}

export default function ScrollIndicator({
  contentHeight,
  viewportHeight,
  scrollOffset,
  animatedScrollOffset,
  thumbHeight = 40,
  proportional = false,
  trackStyle,
}: ScrollIndicatorProps) {
  const [trackHeight, setTrackHeight] = useState(0);

  // Optional shared progress avoids re-rendering a large form on every scroll.
  const thumbStyle = useAnimatedStyle(() => {
    const maximumOffset = Math.max(1, contentHeight - viewportHeight);
    const progress = Math.min(
      1,
      Math.max(
        0,
        (animatedScrollOffset?.value ?? scrollOffset) / maximumOffset,
      ),
    );
    const requested = proportional
      ? Math.max(
          thumbHeight,
          trackHeight * (viewportHeight / Math.max(1, contentHeight)),
        )
      : thumbHeight;
    const height = Math.min(Math.max(requested, 0), trackHeight);
    return {
      height,
      transform: [{ translateY: progress * Math.max(0, trackHeight - height) }],
    };
  });

  // A list that fits inside its viewport does not need a scrollbar.
  if (viewportHeight <= 0 || contentHeight <= viewportHeight) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      className="absolute overflow-hidden"
      onLayout={(event) => {
        setTrackHeight(event.nativeEvent.layout.height);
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
