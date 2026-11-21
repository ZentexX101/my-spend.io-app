// Overview-only boundary toggling. Other range calendars retain their existing selection rules.
export function selectOverviewDate(
  current: { startDate: string; endDate: string },
  day: string,
) {
  if (day === current.startDate) return { startDate: "", endDate: "" };
  if (day === current.endDate) return { ...current, endDate: "" };
  if (!current.startDate || current.endDate)
    return { startDate: day, endDate: "" };
  return day < current.startDate
    ? { startDate: day, endDate: current.startDate }
    : { ...current, endDate: day };
}
