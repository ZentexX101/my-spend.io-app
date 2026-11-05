// Pure Income preview adapters; UI can keep these contracts when APIs are added.
import type {
  IncomeEntry,
  IncomeLogFilters,
  IncomeOverviewData,
} from "@/types/Income";
import type { IncomeDraft, IncomeSourceOption } from "@/types/Transaction";
import { parseDateOnly } from "@/utils/date";

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export const formatIncomeAmount = (amount: number) =>
  moneyFormatter.format(amount);

// Short content needs to fill the viewport before a target offset is reachable.
export function getIncomeFilterExtraSpace(
  listHeight: number,
  contentHeight: number,
  targetOffset: number,
): number {
  return Math.max(0, listHeight + targetOffset - contentHeight);
}

export function formatIncomeDateRange(
  filters: Pick<IncomeLogFilters, "startDate" | "endDate">,
): string {
  const start = parseDateOnly(filters.startDate);
  const end = parseDateOnly(filters.endDate);
  const format = (date: Date, includeYear = true) =>
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: includeYear ? "numeric" : undefined,
    });
  if (start && end) {
    if (filters.startDate === filters.endDate) return format(start);
    return `${format(start, start.getFullYear() !== end.getFullYear())} – ${format(end)}`;
  }
  if (start) return `From ${format(start)}`;
  if (end) return `Through ${format(end)}`;
  return "";
}

export function filterIncomeEntries(
  entries: IncomeEntry[],
  filters: IncomeLogFilters,
  search: string,
): IncomeEntry[] {
  const query = search.trim().toLowerCase();
  return entries
    .filter((entry) => {
      if (!parseDateOnly(entry.date)) return false;
      if (
        query &&
        !`${entry.source.name} ${entry.paymentMethod} ${entry.notes}`
          .toLowerCase()
          .includes(query)
      )
        return false;
      if (filters.startDate && entry.date < filters.startDate) return false;
      if (filters.endDate && entry.date > filters.endDate) return false;
      if (
        filters.categories.length &&
        !filters.categories.includes(entry.source.name)
      )
        return false;
      return (
        filters.method === "Default" || entry.paymentMethod === filters.method
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function incomeEntryToDraft(entry: IncomeEntry): IncomeDraft {
  return {
    amount: String(entry.amount),
    date: entry.date,
    source: entry.source.name,
    paymentMethod: entry.paymentMethod,
    notes: entry.notes,
  };
}

// Call after validation. Preserve the entry ID and artwork for unchanged sources.
export function applyIncomeDraft(
  entry: IncomeEntry,
  draft: IncomeDraft,
  sources: IncomeSourceOption[],
): IncomeEntry {
  const sourceName = draft.source.trim();
  const source =
    sourceName === entry.source.name
      ? entry.source
      : (sources.find((option) => option.name === sourceName) ?? {
          id: sourceName,
          name: sourceName,
        });
  return {
    ...entry,
    amount: Number(draft.amount),
    date: draft.date,
    source,
    paymentMethod: draft.paymentMethod,
    notes: draft.notes.trim(),
  };
}

// A local approximation for the explicit preview period, not a backend stats formula.
// Log filters never alter the overview period. Edits/deletions do update its data.
export function buildIncomePreviewOverview(
  entries: IncomeEntry[],
  period: {
    startDate: string;
    endDate: string;
    label: string;
  },
): IncomeOverviewData {
  const included = entries.filter(
    (entry) => entry.date >= period.startDate && entry.date <= period.endDate,
  );
  const groups = new Map<
    string,
    { source: IncomeSourceOption; amount: number; changePercent: null }
  >();
  let total = 0;
  for (const entry of included) {
    total += entry.amount;
    const group = groups.get(entry.source.id);
    if (group) group.amount += entry.amount;
    else
      groups.set(entry.source.id, {
        source: entry.source,
        amount: entry.amount,
        changePercent: null,
      });
  }
  const start = parseDateOnly(period.startDate);
  const end = parseDateOnly(period.endDate);
  const months =
    start && end
      ? Math.max(
          1,
          (end.getFullYear() - start.getFullYear()) * 12 +
            end.getMonth() -
            start.getMonth() +
            1,
        )
      : 1;
  return {
    periodLabel: period.label,
    totalAmount: total,
    averageMonthlyAmount: total / months,
    topSources: [...groups.values()].sort((a, b) => b.amount - a.amount),
  };
}
