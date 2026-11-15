// Shares measured, viewport-clamped and scrollable chart details across reports.
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";

export default function ReportChartTooltip({
  x,
  y,
  canvasWidth,
  description,
  children,
  plotHeight = 240,
  axisWidth = 44,
  maximumWidth = 180,
}: {
  x: number;
  y: number;
  canvasWidth: number;
  description: string;
  children: ReactNode;
  plotHeight?: number;
  axisWidth?: number;
  maximumWidth?: number;
}) {
  const [height, setHeight] = useState(0);
  const width = Math.max(
    1,
    Math.min(maximumWidth, canvasWidth - axisWidth - 12),
  );
  const left = Math.max(
    axisWidth,
    Math.min(canvasWidth - width - 6, x - width / 2),
  );
  const preferredTop = y - height - 12 >= 0 ? y - height - 12 : y + 12;
  const top = Math.max(0, Math.min(plotHeight - height, preferredTop));
  return (
    <View
      accessible={height > 0}
      accessibilityLabel={description}
      accessibilityLiveRegion="polite"
      accessibilityElementsHidden={height === 0}
      importantForAccessibility={height === 0 ? "no-hide-descendants" : "yes"}
      pointerEvents={height > 0 ? "auto" : "none"}
      className="absolute overflow-hidden rounded border border-inputFieldBorder bg-white"
      style={{
        left,
        top,
        width,
        maxHeight: plotHeight - 16,
        opacity: height > 0 ? 1 : 0,
        zIndex: 20,
      }}
      onLayout={(event) => {
        const next = event.nativeEvent.layout.height;
        setHeight((current) =>
          Math.abs(current - next) < 0.5 ? current : next,
        );
      }}
    >
      <ScrollView
        nestedScrollEnabled
        directionalLockEnabled
        showsVerticalScrollIndicator
        style={{ maxHeight: plotHeight - 18 }}
      >
        {children}
      </ScrollView>
    </View>
  );
}
