// Keep the anchored inbox inside the usable native window; never grow under system bars.
export interface NotificationAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}
export function notificationPanelFrame(
  anchor: NotificationAnchor,
  viewport: { width: number; height: number },
  insets: { top: number; right: number; bottom: number; left: number },
) {
  const left = insets.left + 12;
  const width = Math.max(0, viewport.width - left - insets.right - 12);
  const bottom = Math.max(
    insets.top + 12,
    viewport.height - insets.bottom - 12,
  );
  const top = Math.max(
    insets.top + 8,
    Math.min(anchor.y + anchor.height + 12, bottom - 180),
  );
  return {
    left,
    top,
    width,
    maxHeight: Math.max(0, Math.min(560, bottom - top)),
  };
}
