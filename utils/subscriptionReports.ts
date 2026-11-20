// Pure local report models; saved amounts are not a payment ledger.
import type { SubscriptionEntry } from "@/types/Subscription";
import { BILLING_FREQUENCY_OPTIONS } from "@/utils/constants/subscription";
import { parseDateOnly } from "@/utils/date";
import { getReportWindow, type ReportRange } from "@/utils/reports";

function validEntries(entries: SubscriptionEntry[], today: string) {
  if (!parseDateOnly(today)) return [];
  return entries.filter(
    (e) =>
      Number.isFinite(e.amount) &&
      e.amount > 0 &&
      Boolean(parseDateOnly(e.startDate)) &&
      (!e.endDate ||
        (Boolean(parseDateOnly(e.endDate)) && e.endDate >= e.startDate)) &&
      BILLING_FREQUENCY_OPTIONS.some((f) => f.id === e.billingFrequency),
  );
}
export function filterSubscriptionReportEntries(
  entries: SubscriptionEntry[],
  range: ReportRange,
  today: string,
) {
  const window = getReportWindow(range, today);
  return validEntries(entries, today).filter(
    (e) =>
      e.startDate <= today && (!window.start || e.startDate >= window.start),
  );
}
export function buildSubscriptionReportSummary(
  entries: SubscriptionEntry[],
  today: string,
) {
  const valid = validEntries(entries, today);
  return {
    total: valid.length,
    active: valid.filter(
      (e) => e.startDate <= today && (!e.endDate || e.endDate >= today),
    ).length,
    recorded: valid.reduce((sum, e) => sum + e.amount, 0),
    autoRenewal: valid.filter((e) => e.isAutoRenewal).length,
  };
}
// Keep accepted report order/colors stable when the form adds the other website billing cycles.
const ORIGINAL_CYCLES = ["weekly", "monthly", "quarterly", "yearly"];
const REPORT_FREQUENCIES = [
  ...ORIGINAL_CYCLES.map(
    (id) => BILLING_FREQUENCY_OPTIONS.find((option) => option.id === id)!,
  ),
  ...BILLING_FREQUENCY_OPTIONS.filter(
    (option) => !ORIGINAL_CYCLES.includes(option.id),
  ),
];
const COLORS = [
  "#EA8750",
  "#FFC637",
  "#FF63B2",
  "#8756FF",
  "#38BDF8",
  "#34D399",
  "#F87171",
  "#A78BFA",
];
export function buildSubscriptionReportCycles(
  entries: SubscriptionEntry[],
  range: ReportRange,
  today: string,
) {
  const filtered = filterSubscriptionReportEntries(entries, range, today);
  return REPORT_FREQUENCIES.map((frequency, index) => {
    const amount = filtered.filter(
      (e) => e.billingFrequency === frequency.id,
    ).length;
    return {
      id: frequency.id,
      name: frequency.name,
      amount,
      percent: filtered.length ? (amount / filtered.length) * 100 : 0,
      color: COLORS[index],
    };
  }).filter((row) => row.amount > 0);
}
const byName = (a: SubscriptionEntry, b: SubscriptionEntry) =>
  a.serviceName.localeCompare(b.serviceName) || a.id.localeCompare(b.id);
export function buildSubscriptionReportLists(
  entries: SubscriptionEntry[],
  range: ReportRange,
  today: string,
) {
  return {
    upcoming: validEntries(entries, today)
      .filter(
        (e) =>
          Boolean(parseDateOnly(e.nextBillingDate)) &&
          e.nextBillingDate >= today &&
          e.nextBillingDate >= e.startDate &&
          (!e.endDate || e.nextBillingDate <= e.endDate),
      )
      .sort(
        (a, b) =>
          a.nextBillingDate.localeCompare(b.nextBillingDate) || byName(a, b),
      ),
    expensive: filterSubscriptionReportEntries(entries, range, today).sort(
      (a, b) => b.amount - a.amount || byName(a, b),
    ),
  };
}
