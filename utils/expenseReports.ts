// Derives Expense report totals/rankings from session entries; no API payloads.
import type { ExpenseCategoryOption, ExpenseEntry } from "@/types/Expense";
import type { IncomeEntry } from "@/types/Income";
import { parseDateOnly } from "@/utils/date";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import {
  getReportWindow,
  shiftReportDate,
  type ReportRange,
  type ChartReportRange,
  type IncomeReportPoint,
} from "@/utils/reports";

export const EXPENSE_REPORT_COLORS = {
  slices: ["#48DFB2", "#FFBF5E", "#9B56E8", "#F63D60", "#5994ED", "#38B8C9"],
  empty: "#E9E9E9",
  total: "#F0465D",
  currentPeriod: "#5197FF",
  previousPeriod: "#E1368E",
};

export interface ExpenseComparisonPoint {
  label: string;
  current: IncomeReportPoint;
  previous: IncomeReportPoint;
}

// Date#toLocaleDateString can construct a native formatter for every point.
// Keep only the two fixed en-US formats, not report data or unbounded date caches.
let dayFormatter: Intl.DateTimeFormat | undefined;
let monthFormatter: Intl.DateTimeFormat | undefined;
function comparisonDateLabel(date: Date, monthly = false) {
  if (monthly) {
    monthFormatter ??= new Intl.DateTimeFormat("en-US", {
      month: "short", year: "2-digit",
    });
    return monthFormatter.format(date);
  }
  dayFormatter ??= new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
  return dayFormatter.format(date);
}

// Preview rule: align equal-length consecutive periods, not assumed API month labels.
export function buildExpenseComparison(
  entries: ExpenseEntry[],
  range: ChartReportRange,
  today: string,
): { points: ExpenseComparisonPoint[]; hasData: boolean } {
  if (!parseDateOnly(today)) return { points: [], hasData: false };
  const days = Number(range);
  const { start } = getReportWindow(range, today);
  const previousStart = shiftReportDate(start, -days);
  const included = validExpenses(entries, today).filter(
    (entry) => entry.date >= previousStart,
  );
  const daily = new Map<string, ExpenseEntry[]>();
  for (const entry of included) {
    const bucket = daily.get(entry.date) ?? [];
    bucket.push(entry);
    daily.set(entry.date, bucket);
  }
  const buckets = new Map<string, { start: string; end: string }>();
  for (let offset = 0; offset < days; offset += 1) {
    const date = shiftReportDate(start, offset);
    const key = range === "365" ? date.slice(0, 7) : date;
    const bucket = buckets.get(key);
    if (bucket) bucket.end = date;
    else buckets.set(key, { start: date, end: date });
  }
  const labelDate = (value: string) => {
    const date = parseDateOnly(value);
    return date ? comparisonDateLabel(date) : value;
  };
  const makePoint = (first: string, last: string): IncomeReportPoint => {
    const amounts = new Map<string, number>();
    let value = 0;
    for (let day = first; day <= last; day = shiftReportDate(day, 1)) {
      for (const entry of daily.get(day) ?? []) {
        value += entry.amount;
        const name = entry.category.name || "Uncategorized";
        amounts.set(name, (amounts.get(name) ?? 0) + entry.amount);
      }
    }
    return {
      value,
      label: "",
      dateLabel:
        first === last
          ? labelDate(first)
          : `${labelDate(first)} – ${labelDate(last)}`,
      breakdown: [...amounts.entries()]
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
    };
  };
  return {
    hasData: included.length > 0,
    points: [...buckets.values()].map((bucket) => {
      const date = parseDateOnly(bucket.start);
      return {
        label:
          range === "365"
            ? (date ? comparisonDateLabel(date, true) : "")
            : String(date?.getDate() ?? ""),
        current: makePoint(bucket.start, bucket.end),
        previous: makePoint(
          shiftReportDate(bucket.start, -days),
          shiftReportDate(bucket.end, -days),
        ),
      };
    }),
  };
}

export interface ExpenseReportGroup {
  id: string;
  name: string;
  amount: number;
  percent: number;
  change: number | "New" | null;
  color: string;
  category?: ExpenseCategoryOption;
}

function validExpenses(entries: ExpenseEntry[], today: string) {
  return entries.filter(
    (entry) =>
      Boolean(parseDateOnly(entry.date)) &&
      entry.date <= today &&
      Number.isFinite(entry.amount) &&
      entry.amount > 0,
  );
}

export function buildExpenseReportSummary(
  expenses: ExpenseEntry[],
  incomes: IncomeEntry[],
  today: string,
) {
  const included = validExpenses(expenses, today);
  const includedIncomes = incomes.filter(
    (entry) =>
      Boolean(parseDateOnly(entry.date)) &&
      entry.date <= today &&
      Number.isFinite(entry.amount) &&
      entry.amount > 0,
  );
  const expense = included.reduce((sum, entry) => sum + entry.amount, 0);
  const firstDate = included.map((entry) => entry.date).sort()[0];
  const first = firstDate ? parseDateOnly(firstDate) : null;
  const end = parseDateOnly(today);
  const days =
    first && end
      ? Math.max(
          1,
          (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
            Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) /
            86400000 +
            1,
        )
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
    income: includedIncomes.length
      ? includedIncomes.reduce((sum, entry) => sum + entry.amount, 0)
      : null,
    expense: included.length ? expense : null,
    daily: included.length ? expense / days : null,
    monthly: included.length ? expense / months : null,
  };
}

export function buildExpenseReportGroups(
  entries: ExpenseEntry[],
  range: ReportRange,
  today: string,
  kind: "category" | "event",
): ExpenseReportGroup[] {
  const window = getReportWindow(range, today);
  const previousEnd = shiftReportDate(window.start || today, -1);
  const previousStart =
    range === "lifetime" ? "" : shiftReportDate(window.start, -Number(range));
  const current = new Map<
    string,
    { name: string; amount: number; category?: ExpenseCategoryOption }
  >();
  const previous = new Map<string, number>();

  for (const entry of validExpenses(entries, today)) {
    const name =
      kind === "category" ? entry.category.name.trim() : entry.event.trim();
    if (!name) continue; // An unassigned event must not become an invented Regular event.
    const id = kind === "category" ? entry.category.id || name : name;
    if (entry.date >= window.start) {
      const group = current.get(id);
      if (group) group.amount += entry.amount;
      else
        current.set(id, {
          name,
          amount: entry.amount,
          ...(kind === "category" ? { category: entry.category } : {}),
        });
    } else if (
      range !== "lifetime" &&
      entry.date >= previousStart &&
      entry.date <= previousEnd
    ) {
      previous.set(id, (previous.get(id) ?? 0) + entry.amount);
    }
  }

  const total = [...current.values()].reduce(
    (sum, group) => sum + group.amount,
    0,
  );
  return [...current.entries()]
    .map(([id, group]): ExpenseReportGroup => {
      const before = previous.get(id) ?? 0;
      const knownIndex = EXPENSE_CATEGORY_OPTIONS.findIndex(
        (category) => category.id === id,
      );
      const colorIndex =
        knownIndex >= 0
          ? knownIndex
          : [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
      return {
        id,
        ...group,
        percent: total > 0 ? (group.amount / total) * 100 : 0,
        change:
          range === "lifetime"
            ? null
            : before === 0
              ? "New"
              : ((group.amount - before) / before) * 100,
        color:
          EXPENSE_REPORT_COLORS.slices[
            colorIndex % EXPENSE_REPORT_COLORS.slices.length
          ],
      };
    })
    .sort(
      (a, b) =>
        b.amount - a.amount ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id),
    );
}
