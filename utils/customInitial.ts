// Custom text badges use their catalog color, or the existing primary green if absent.
export function customInitialBackground(color?: string) {
  const value = color?.trim();
  return value && /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value)
    ? value
    : "#00A46B";
}
