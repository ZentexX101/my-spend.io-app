// Observe the existing chart scroll owner; never move the chart or alter selection.
import { useLayoutEffect, useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import type { ChartScrollMetrics } from "@/utils/chartScrollCue";

export default function useChartScrollCue(viewport: number, content: number) {
  // Gifted Charts already scrolls to end on content layout. Match that initial
  // position before any touch; native events replace these spacing estimates.
  const metrics = useSharedValue<ChartScrollMetrics>({
    viewport,
    content,
    offset: Math.max(0, content - viewport),
  });
  const [overflows, setOverflows] = useState(content > viewport + 1);
  const overflowRef = useRef(overflows);
  useLayoutEffect(() => {
    const previous = metrics.value;
    const wasLatest =
      previous.offset >= Math.max(0, previous.content - previous.viewport) - 2;
    metrics.value = {
      viewport,
      content,
      offset: wasLatest
        ? Math.max(0, content - viewport)
        : Math.min(previous.offset, Math.max(0, content - viewport)),
    };
    const next = content > viewport + 1;
    overflowRef.current = next;
    setOverflows(next);
  }, [viewport, content, metrics]);

  const observeScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const viewport = layoutMeasurement.width;
    const content = contentSize.width;
    if (
      viewport <= 0 ||
      !Number.isFinite(viewport) ||
      !Number.isFinite(content) ||
      !Number.isFinite(contentOffset.x)
    )
      return;
    metrics.value = { viewport, content, offset: contentOffset.x };
    const next = content > viewport + 1;
    // Only a visibility boundary updates React; scrolling itself updates one
    // shared value via the library's existing JS callback (not a native worklet).
    if (next !== overflowRef.current) {
      overflowRef.current = next;
      setOverflows(next);
    }
  };
  return { metrics, overflows, observeScroll };
}
