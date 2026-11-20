// Local Product report models. Date-window semantics are explicit until API work.
import type { ProductCategoryOption, ProductEntry } from "@/types/Product";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import { parseDateOnly } from "@/utils/date";
import {
  getReportWindow,
  shiftReportDate,
  type ReportRange,
} from "@/utils/reports";

export const PRODUCT_REPORT_COLORS = [
  "#8756FF",
  "#FFC637",
  "#FF63B2",
  "#557BFF",
  "#35BDA4",
  "#EA8750",
];
export const PRODUCT_EXPIRING_DAYS = 30;

export interface ProductReportCategory {
  id: string;
  name: string;
  category: ProductCategoryOption;
  amount: number; // Number of products, never their monetary value.
  percent: number;
  color: string;
}

export function productReportDays(first: string, last: string): number | null {
  const a = parseDateOnly(first);
  const b = parseDateOnly(last);
  if (!a || !b) return null;
  return Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      86400000,
  );
}

export function filterProductReportEntries(
  entries: ProductEntry[],
  range: ReportRange,
  today: string,
): ProductEntry[] {
  if (!parseDateOnly(today)) return [];
  const { start } = getReportWindow(range, today);
  return entries.filter(
    (entry) =>
      Boolean(parseDateOnly(entry.warrantyStartDate)) &&
      entry.warrantyStartDate >= start &&
      entry.warrantyStartDate <= today &&
      Number.isFinite(entry.price) &&
      entry.price > 0,
  );
}

export function buildProductReportCategories(
  entries: ProductEntry[],
  range: ReportRange,
  today: string,
): ProductReportCategory[] {
  const included = filterProductReportEntries(entries, range, today);
  const groups = new Map<
    string,
    { category: ProductCategoryOption; amount: number }
  >();
  for (const entry of included) {
    const name = entry.category.name.trim() || "Uncategorized";
    const id = entry.category.id.trim() || name;
    const group = groups.get(id);
    if (group) group.amount += 1;
    else
      groups.set(id, { category: { ...entry.category, id, name }, amount: 1 });
  }
  return [...groups.entries()]
    .map(([id, group]) => {
      const known = PRODUCT_CATEGORY_OPTIONS.findIndex(
        (category) => category.id === id,
      );
      const colorIndex =
        known >= 0
          ? known
          : [...id].reduce(
              (sum, character) => sum + character.charCodeAt(0),
              0,
            );
      return {
        id,
        name: group.category.name,
        category: group.category,
        amount: group.amount,
        percent: included.length ? (group.amount / included.length) * 100 : 0,
        color: PRODUCT_REPORT_COLORS[colorIndex % PRODUCT_REPORT_COLORS.length],
      };
    })
    .sort(
      (a, b) =>
        b.amount - a.amount ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id),
    );
}

export function buildProductReportSummary(
  entries: ProductEntry[],
  today: string,
) {
  const categories = buildProductReportCategories(entries, "lifetime", today);
  return {
    total: categories.reduce((sum, row) => sum + row.amount, 0),
    categories: categories.length,
    topCategory: categories[0]?.category ?? null,
  };
}

export function buildProductReportLists(
  entries: ProductEntry[],
  today: string,
  oldestRange: ReportRange,
  longestRange: ReportRange,
) {
  const tie = (a: ProductEntry, b: ProductEntry) =>
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  const validWarranty = (entry: ProductEntry) => {
    const days = productReportDays(
      entry.warrantyStartDate,
      entry.warrantyEndDate,
    );
    return days !== null && days >= 0;
  };
  const soonEnd = shiftReportDate(today, PRODUCT_EXPIRING_DAYS);
  return {
    soon: filterProductReportEntries(entries, "lifetime", today)
      .filter(
        (entry) =>
          validWarranty(entry) &&
          entry.warrantyEndDate >= today &&
          entry.warrantyEndDate <= soonEnd,
      )
      .sort(
        (a, b) =>
          a.warrantyEndDate.localeCompare(b.warrantyEndDate) || tie(a, b),
      ),
    oldest: filterProductReportEntries(entries, oldestRange, today).sort(
      (a, b) =>
        a.warrantyStartDate.localeCompare(b.warrantyStartDate) || tie(a, b),
    ),
    longest: filterProductReportEntries(entries, longestRange, today)
      .filter(validWarranty)
      .sort(
        (a, b) =>
          (productReportDays(b.warrantyStartDate, b.warrantyEndDate) ?? 0) -
            (productReportDays(a.warrantyStartDate, a.warrantyEndDate) ?? 0) ||
          tie(a, b),
      ),
  };
}

export function formatProductReportDate(value: string): string {
  return (
    parseDateOnly(value)?.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) ?? "N/A"
  );
}

export function formatProductWarranty(
  entry: Pick<ProductEntry, "warrantyStartDate" | "warrantyEndDate">,
): string {
  const start = parseDateOnly(entry.warrantyStartDate);
  const end = parseDateOnly(entry.warrantyEndDate);
  const days = productReportDays(
    entry.warrantyStartDate,
    entry.warrantyEndDate,
  );
  if (!start || !end || days === null || days < 0) return "N/A";
  const years = end.getFullYear() - start.getFullYear();
  if (
    years > 0 &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  )
    return `${years} ${years === 1 ? "year" : "years"}`;
  const months = years * 12 + end.getMonth() - start.getMonth();
  if (months > 0 && start.getDate() === end.getDate())
    return `${months} ${months === 1 ? "month" : "months"}`;
  return `${days} ${days === 1 ? "day" : "days"}`;
}
