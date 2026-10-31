// Displays a reusable vertical scroll indicator for a scrollable list.
// The parent owns scrolling and supplies the list measurements.
import { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

interface ScrollIndicatorProps {
  contentHeight: number;
  viewportHeight: number;
  scrollOffset: number;
  thumbHeight?: number;
  proportional?: boolean;
  trackStyle?: StyleProp<ViewStyle>;
}

export default function ScrollIndicator({
  contentHeight,
  viewportHeight,
  scrollOffset,
  thumbHeight = 40,
  proportional = false,
  trackStyle,
}: ScrollIndicatorProps) {
  const [trackHeight, setTrackHeight] = useState(0);

  // A list that fits inside its viewport does not need a scrollbar.
  if (viewportHeight <= 0 || contentHeight <= viewportHeight) {
    return null;
  }

  const maximumScrollOffset = contentHeight - viewportHeight;

  // Clamp progress because native overscroll can produce values outside 0–1.
  const progress = Math.min(1, Math.max(0, scrollOffset / maximumScrollOffset));

  // Proportional mode represents how much of the content is currently visible.
  // The supplied thumbHeight becomes its minimum size.
  const requestedThumbHeight = proportional
    ? Math.max(thumbHeight, trackHeight * (viewportHeight / contentHeight))
    : thumbHeight;

  const actualThumbHeight = Math.min(
    Math.max(requestedThumbHeight, 0),
    trackHeight,
  );

  const thumbTravel = Math.max(trackHeight - actualThumbHeight, 0);
  const thumbTop = progress * thumbTravel;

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
        <View
          className="absolute left-0 right-0 rounded-full bg-primaryGreen"
          style={{
            height: actualThumbHeight,
            transform: [{ translateY: thumbTop }],
          }}
        />
      )}
    </View>
  );
}
