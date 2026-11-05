// Handles date-only values without introducing UTC timezone shifts.

// Noon avoids most daylight-saving transitions that occur around midnight.
export function createLocalDate(
  year: number,
  monthIndex: number,
  day: number,
): Date {
  const date = new Date(0);
  date.setHours(12, 0, 0, 0);
  date.setFullYear(year, monthIndex, day);
  return date;
}

export function toDateOnly(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split("-").map(Number);
  const date = createLocalDate(year, month - 1, day);

  // Date automatically rolls invalid dates forward, so check all parts.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function formatDateOnly(value: string): string {
  const date = parseDateOnly(value);
  if (!date) return "";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `${day}-${month}-${String(date.getFullYear()).padStart(4, "0")}`;
}

// Shared inclusive bounds: transaction dates and reminder dates use different limits.
export function isDateKeyInBounds(
  value: string,
  minimum: string,
  maximum: string,
): boolean {
  return Boolean(parseDateOnly(value)) && value >= minimum && value <= maximum;
}
