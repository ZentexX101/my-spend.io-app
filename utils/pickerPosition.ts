// Space required to reveal a dropdown below its field inside a scrollable body.
export function getBelowPickerSpace({
  fieldBottom,
  viewportHeight,
  contentHeight,
  offset,
  panelHeight,
}: {
  fieldBottom: number;
  viewportHeight: number;
  contentHeight: number;
  offset: number;
  panelHeight: number;
}) {
  const missing = Math.max(0, fieldBottom + panelHeight - viewportHeight);
  const targetOffset = Math.max(0, offset) + missing;
  return {
    targetOffset,
    // Include the short-content deficit, not just the missing panel height.
    extraSpace: Math.max(0, viewportHeight + targetOffset - contentHeight),
  };
}
