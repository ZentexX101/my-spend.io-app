// Dark enough for white initials; includes existing app colors and related tones.
export const CUSTOM_INITIAL_COLORS = [
  "#008457",
  "#545454",
  "#C53D39",
  "#7319A7",
  "#A66000",
  "#0062B2",
  "#750094",
  "#007F7D",
  "#1668AD",
  "#374151",
  "#6D28D9",
  "#BE185D",
  "#B45309",
  "#047857",
  "#0E7490",
  "#4338CA",
  "#9F1239",
  "#4D7C0F",
  "#7E22CE",
  "#0369A1",
] as const;

export function customInitialBackground(color?: string): string | undefined {
  const value = color?.trim();
  if (!value || !/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) return;
  const hex = value.slice(1).toUpperCase();
  const rgb =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => char + char)
          .join("")
      : hex.slice(0, 6);
  // Translucent colors can disappear against the page just like white.
  if (rgb === "FFFFFF" || (hex.length === 8 && hex.slice(6) !== "FF")) return;
  return value;
}
