// Convert the display wheel's 12-hour values to/from the draft's stable HH:mm format.
export interface TimeWheelValue {
  hour: number;
  minute: number;
  period: "AM" | "PM";
}

export function toTimeWheelValue(value: string): TimeWheelValue {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    return { hour: 9, minute: 0, period: "AM" };
  const [hour, minute] = value.split(":").map(Number);
  return { hour: hour % 12 || 12, minute, period: hour >= 12 ? "PM" : "AM" };
}

export function fromTimeWheelValue(value: TimeWheelValue): string {
  const hour = (value.hour % 12) + (value.period === "PM" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${String(value.minute).padStart(2, "0")}`;
}

export function getWheelIndex(
  offset: number,
  rowHeight: number,
  count: number,
) {
  return Math.max(0, Math.min(count - 1, Math.round(offset / rowHeight)));
}
