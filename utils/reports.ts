// Builds local report data independently from UI and future API responses.
import type { ExpenseEntry } from "@/types/Expense";
import type { IncomeEntry } from "@/types/Income";
import type { IncomeSourceOption } from "@/types/Transaction";
import { parseDateOnly, toDateOnly } from "@/utils/date";

export type ReportRange =
  | "7"
  | "15"
  | "30"
  | "365"
  | "lifetime"
  | "thisMonth"
  | "lastMonth"
  | "thisYear"
  | "lastYear"
  | "thisMonthVsLastMonth";
export type ChartReportRange = Exclude<ReportRange, "thisMonthVsLastMonth">;

export const REPORT_RANGES: {
  value: ReportRange;
  label: string;
}[] = [
  { value: "7", label: "Last 7 days" },
  { value: "15", label: "Last 15 days" },
  { value: "thisMonth", label: "This Month" },
  { value: "lastMonth", label: "Last Month" },
  { value: "thisYear", label: "This Year" },
  { value: "lastYear", label: "Last Year" },
  { value: "lifetime", label: "Lifetime" },
  { value: "thisMonthVsLastMonth", label: "This Month vs Last Month" },
];

// Named chart colours follow the Income Figma design.
export const REPORT_COLORS = {
  incomeLine: "#FFBB38",
  white: "#FFFFFF",
  transparent: "transparent",
  text: "#545454",
  border: "#ECECEC",
};

export interface ReportBreakdown {
  name: string;
  amount: number;
}

export interface IncomeReportPoint {
  value: number;
  label: string;
  dateLabel: string;
  breakdown: ReportBreakdown[];
}

export interface IncomeCategoryReport {
  source: IncomeSourceOption;
  amount: number;
  change: number | "New" | null;
}

export interface IncomeReportSummary {
  income: number | null;
  expense: number | null;
  daily: number | null;
  monthly: number | null;
}

export function shiftReportDate(value: string, days: number): string {
  const date = parseDateOnly(value);
  if (!date) return value;

  date.setDate(date.getDate() + days);
  return toDateOnly(date);
}

function civilDayNumber(value: string): number {
  const date = parseDateOnly(value);
  if (!date) return 0;

  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}

function validIncome(entries: IncomeEntry[], today: string): IncomeEntry[] {
  return entries.filter(
    (entry) =>
      Boolean(parseDateOnly(entry.date)) &&
      entry.date <= today &&
      Number.isFinite(entry.amount) &&
      entry.amount > 0,
  );
}

export function getReportWindow(
  range: ReportRange,
  today: string,
): { start: string; end: string } {
  return {
    start:
      range === "lifetime" ? "" : shiftReportDate(today, -(Number(range) - 1)),
    end: today,
  };
}

export function buildIncomeReportSummary(
  incomes: IncomeEntry[],
  expenses: ExpenseEntry[],
  today: string,
): IncomeReportSummary {
  const included = validIncome(incomes, today);
  const includedExpenses = expenses.filter(
    (entry) =>
      Boolean(parseDateOnly(entry.date)) &&
      entry.date <= today &&
      Number.isFinite(entry.amount) &&
      entry.amount > 0,
  );

  const total = included.reduce((sum, entry) => sum + entry.amount, 0);
  const firstDate = included.map((entry) => entry.date).sort()[0];

  const first = firstDate ? parseDateOnly(firstDate) : null;
  const end = parseDateOnly(today);

  const days = firstDate
    ? Math.max(1, civilDayNumber(today) - civilDayNumber(firstDate) + 1)
    : 1;

  const months =
    first && end
      ? Math.max(
          1,
          (end.getFullYear() - first.getFullYear()) * 12 +
            end.getMonth() -
            first.getMonth() +
            1,
        )
      : 1;

  return {
    income: included.length ? total : null,
    expense: includedExpenses.length
      ? includedExpenses.reduce((sum, entry) => sum + entry.amount, 0)
      : null,
    daily: included.length ? total / days : null,
    monthly: included.length ? total / months : null,
  };
}

export function buildIncomeReportTrend(
  entries: IncomeEntry[],
  range: ChartReportRange,
  today: string,
): { points: IncomeReportPoint[]; hasData: boolean } {
  const window = getReportWindow(range, today);
  const monthly = range === "365";

  const included = validIncome(entries, today).filter(
    (entry) => entry.date >= window.start,
  );

  const buckets = new Map<
    string,
    {
      value: number;
      dateLabel: string;
      groups: Map<string, number>;
    }
  >();

  for (
    let day = window.start;
    day <= window.end;
    day = shiftReportDate(day, 1)
  ) {
    const key = monthly ? day.slice(0, 7) : day;
    if (buckets.has(key)) continue;

    const date = parseDateOnly(day);
    if (!date) continue;

    buckets.set(key, {
      value: 0,
      dateLabel: date.toLocaleDateString(
        "en-US",
        monthly
          ? { month: "short", year: "numeric" }
          : { day: "numeric", month: "short", year: "numeric" },
      ),
      groups: new Map(),
    });
  }

  for (const entry of included) {
    const key = monthly ? entry.date.slice(0, 7) : entry.date;
    const bucket = buckets.get(key);
    if (!bucket) continue;

    bucket.value += entry.amount;
    bucket.groups.set(
      entry.source.name,
      (bucket.groups.get(entry.source.name) ?? 0) + entry.amount,
    );
  }

  const all = [...buckets.entries()];
  const labelStep = Math.max(1, Math.ceil(all.length / 7));

  const points = all.map(([key, bucket], index) => {
    const date = parseDateOnly(monthly ? `${key}-01` : key);
    const showLabel = index % labelStep === 0 || index === all.length - 1;

    return {
      value: bucket.value,
      label:
        showLabel && date
          ? monthly
            ? date.toLocaleDateString("en-US", { month: "short" })
            : String(date.getDate())
          : "",
      dateLabel: bucket.dateLabel,
      breakdown: [...bucket.groups.entries()]
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount),
    };
  });

  return { points, hasData: included.length > 0 };
}

export function buildIncomeCategoryReport(
  entries: IncomeEntry[],
  range: ReportRange,
  today: string,
): IncomeCategoryReport[] {
  const included = validIncome(entries, today);
  const window = getReportWindow(range, today);

  const previousEnd = shiftReportDate(window.start || today, -1);
  const previousStart =
    range === "lifetime" ? "" : shiftReportDate(window.start, -Number(range));

  const previous = new Map<string, number>();
  const current = new Map<
    string,
    { source: IncomeSourceOption; amount: number }
  >();

  for (const entry of included) {
    if (entry.date >= window.start) {
      const group = current.get(entry.source.id);
      if (group) group.amount += entry.amount;
      else {
        current.set(entry.source.id, {
          source: entry.source,
          amount: entry.amount,
        });
      }
    } else if (
      range !== "lifetime" &&
      entry.date >= previousStart &&
      entry.date <= previousEnd
    ) {
      previous.set(
        entry.source.id,
        (previous.get(entry.source.id) ?? 0) + entry.amount,
      );
    }
  }

  return [...current.values()]
    .map(({ source, amount }): IncomeCategoryReport => {
      const before = previous.get(source.id) ?? 0;

      return {
        source,
        amount,
        change:
          range === "lifetime"
            ? null
            : before === 0
              ? "New"
              : ((amount - before) / before) * 100,
      };
    })
    .sort(
      (a, b) =>
        b.amount - a.amount || a.source.name.localeCompare(b.source.name),
    );
}
