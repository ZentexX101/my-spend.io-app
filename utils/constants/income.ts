// Supplies local preview data until Income APIs are integrated.
import type { IncomeEntry, IncomeOverviewData } from "@/types/Income";
import { INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";

const salary = INCOME_SOURCE_OPTIONS.find((source) => source.id === "salary")!;

const freelance = INCOME_SOURCE_OPTIONS.find(
  (source) => source.id === "freelance",
)!;

export const INCOME_PREVIEW_ENTRIES: IncomeEntry[] = [
  {
    id: "income-preview-1",
    amount: 3000,
    date: "2025-04-25",
    source: salary,
    paymentMethod: "Bank",
    notes: "Salary payment.",
  },
  {
    id: "income-preview-2",
    amount: 1500,
    date: "2025-04-20",
    source: freelance,
    paymentMethod: "Bank",
    notes: "Freelance project payment.",
  },
  {
    id: "income-preview-3",
    amount: 1500,
    date: "2025-04-12",
    source: freelance,
    paymentMethod: "Cash",
    notes: "",
  },
  {
    id: "income-preview-4",
    amount: 3000,
    date: "2025-04-05",
    source: salary,
    paymentMethod: "Bank",
    notes: "",
  },
];

export const INCOME_PREVIEW_OVERVIEW: IncomeOverviewData = {
  periodLabel: "Apr 01, 2025 – Apr 30, 2025",
  totalAmount: 9000,
  averageMonthlyAmount: 9000,
  topSources: [
    { source: salary, amount: 6000, changePercent: 12.5 },
    { source: freelance, amount: 3000, changePercent: 8.2 },
  ],
};
