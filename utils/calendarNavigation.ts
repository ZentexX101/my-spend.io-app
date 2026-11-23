import { createLocalDate, toDateOnly } from "./date";

// A period is navigable when at least one day overlaps the caller's limits.
export function calendarMonthAllowed(
  year: number,
  month: number,
  min: string,
  max: string,
) {
  return (
    year >= 0 &&
    year <= 9999 &&
    toDateOnly(createLocalDate(year, month, 1)) <= max &&
    toDateOnly(createLocalDate(year, month + 1, 0)) >= min
  );
}

export function calendarYearAllowed(year: number, min: string, max: string) {
  return (
    year >= 0 &&
    year <= 9999 &&
    `${String(year).padStart(4, "0")}-01-01` <= max &&
    `${String(year).padStart(4, "0")}-12-31` >= min
  );
}

export function calendarMonthInYear(
  year: number,
  month: number,
  min: string,
  max: string,
) {
  const first =
    year === Number(min.slice(0, 4)) ? Number(min.slice(5, 7)) - 1 : 0;
  const last =
    year === Number(max.slice(0, 4)) ? Number(max.slice(5, 7)) - 1 : 11;
  return createLocalDate(year, Math.max(first, Math.min(last, month)), 1);
}
