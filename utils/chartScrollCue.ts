// Passive horizontal indicator geometry; reusable in a Reanimated style worklet.
export type ChartScrollMetrics = {
  offset: number;
  viewport: number;
  content: number;
};

export function chartScrollThumb(track: number, metrics: ChartScrollMetrics) {
  "worklet";
  const { offset, viewport, content } = metrics;
  if (
    ![track, offset, viewport, content].every(Number.isFinite) ||
    track <= 0 ||
    viewport <= 0 ||
    content <= viewport + 1
  ) {
    return { width: 0, translateX: 0, visible: false };
  }
  const width = Math.min(track, Math.max(24, (track * viewport) / content));
  const progress = Math.max(0, Math.min(1, offset / (content - viewport)));
  return { width, translateX: progress * (track - width), visible: true };
}
