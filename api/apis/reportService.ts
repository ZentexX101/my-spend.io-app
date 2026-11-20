// Dedicated report reads preserve server measures/order; no local transaction aggregation or writes.
import api from "@/utils/api";
import { unpack } from "./catalogService";
import type { ExpenseReportGroup } from "@/utils/expenseReports";
import type { IncomeReportPoint } from "@/utils/reports";
import type {
  ProductReportRow,
  SubscriptionReportRow,
} from "@/types/RemoteReport";
import { parseDateOnly } from "@/utils/date";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import { SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";

type Row = Record<string, unknown>;
export function object(value: unknown): Row {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid report response.");
  return value as Row;
}
export function number(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw Error("Invalid report amount.");
  return value;
}
export function string(value: unknown): string {
  if (typeof value !== "string" || !value) throw Error("Invalid report label.");
  return value;
}
function reportDate(value: unknown) {
  const day = string(value).slice(0, 10);
  if (!parseDateOnly(day)) throw Error("Invalid report date.");
  return day;
}
export function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw Error("Invalid report list.");
  return value;
}
export async function reportRead(
  path: string,
  params: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<unknown> {
  return unpack((await api.get(path, { params, signal })).data);
}
export function summary(
  value: unknown,
  keys: string[],
): Record<string, number> {
  const row = object(value);
  return Object.fromEntries(keys.map((key) => [key, number(row[key])]));
}
const colors = [
  "#48DFB2",
  "#FFBF5E",
  "#9B56E8",
  "#F63D60",
  "#5994ED",
  "#38B8C9",
];
export function groups(value: unknown, pie = false): ExpenseReportGroup[] {
  const rows = array(pie ? object(value).pieData : value);
  const amounts = rows.map((value) =>
    number(object(value)[pie ? "value" : "currentAmount"]),
  );
  const total = amounts.reduce((a, b) => a + b, 0);
  return rows.map((value, index) => {
    const row = object(value),
      name = string(
        row[
          pie ? "name" : row.eventType !== undefined ? "eventType" : "category"
        ],
      );
    const change =
      row.change === null || row.change === undefined
        ? null
        : row.change === "New"
          ? "New"
          : number(row.change);
    return {
      id: pie && typeof row.color === "string" ? `${name}|${row.color}` : name,
      name,
      category:
        typeof row.category === "string"
          ? EXPENSE_CATEGORY_OPTIONS.find(
              (c) => c.name.toLowerCase() === name.toLowerCase(),
            ) || {
              id: name,
              name,
              color: typeof row.color === "string" ? row.color : undefined,
            }
          : undefined,
      amount: amounts[index],
      percent: pie
        ? number(row.percent)
        : total
          ? (amounts[index] / total) * 100
          : 0,
      change,
      color:
        typeof row.color === "string" && row.color
          ? row.color
          : colors[index % colors.length],
    };
  });
}
export function periods(
  value: unknown,
): { label: string; rows: ExpenseReportGroup[] }[] {
  const row = object(value);
  return row.currentPeriod !== undefined
    ? [
        { label: "This Month", rows: groups(row.currentPeriod, true) },
        { label: "Last Month", rows: groups(row.previousPeriod, true) },
      ]
    : [{ label: "", rows: groups(row, true) }];
}
export function trend(value: unknown): IncomeReportPoint[] {
  return array(object(value).chartData).map((value) => {
    const row = object(value),
      label = string(row.label);
    // Server labels are day/month or month/year: do not invent a year/date from the device clock.
    return {
      value: number(row.amount),
      label,
      dateLabel: label,
      breakdown: array(row.categories).map((value) => {
        const category = object(value);
        return {
          name: string(category.category),
          amount: number(category.amount),
        };
      }),
    };
  });
}
export function products(value: unknown): ProductReportRow[] {
  return array(value).map((value) => {
    const row = object(value),
      name = string(row.name),
      category = string(row.category);
    return {
      id: string(row.productId || row._id),
      name,
      price: number(row.price),
      category: {
        ...PRODUCT_CATEGORY_OPTIONS.find(
          (c) => c.name.toLowerCase() === category.toLowerCase(),
        ),
        id: category,
        name: category,
        color: typeof row.color === "string" ? row.color : undefined,
      },
      warrantyStartDate: reportDate(row.purchaseDate),
      warrantyEndDate: reportDate(row.warrantyEndDate),
      shopDetails: typeof row.description === "string" ? row.description : "",
    };
  });
}
export function subscriptions(value: unknown): SubscriptionReportRow[] {
  return array(value).map((value) => {
    const row = object(value),
      category = string(row.category);
    return {
      id: string(row.subscriptionId || row._id),
      serviceName: string(row.platformName),
      amount: number(row.subscriptionFee),
      category: {
        ...SUBSCRIPTION_CATEGORY_OPTIONS.find(
          (c) => c.name.toLowerCase() === category.toLowerCase(),
        ),
        id: category,
        name: category,
      },
      billingFrequency: string(row.paymentCycle),
      nextBillingDate: reportDate(row.nextPaymentDate),
      isAutoRenewal: row.isAutoRenewal === true,
      paymentMethod:
        typeof row.paymentMethod === "string" ? row.paymentMethod : "",
      cardLastDigits:
        typeof row.lastThreeDigitsOfCard === "string"
          ? row.lastThreeDigitsOfCard
          : "",
    };
  });
}
export interface ReportPdfData {
  totalIncome: number;
  expensesByCategory: { category: string; totalExpense: number }[];
}
export function pdfData(value: unknown): ReportPdfData {
  const row = object(value);
  return {
    totalIncome: number(row.totalIncome),
    expensesByCategory: array(row.expensesByCategory).map((value) => {
      const item = object(value);
      return {
        category: string(item.category),
        totalExpense: number(item.totalExpense),
      };
    }),
  };
}
