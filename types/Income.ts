// Defines display-ready Income overview and log data.
import type { IncomeSourceOption } from "@/types/Transaction";

export interface IncomeEntry {
  id: string;
  amount: number;
  date: string;
  source: IncomeSourceOption;
  paymentMethod: string;
  notes: string;
}

export interface IncomeOverviewData {
  periodLabel: string;
  totalAmount: number | null;
  averageMonthlyAmount: number | null;
  topSources: {
    source: IncomeSourceOption;
    amount: number;
    changePercent: number | null;
  }[];
}

// Shared filter shape for local filtering and a future API adapter.
export interface IncomeLogFilters {
  startDate: string;
  endDate: string;
  categories: string[];
  method: string;
}
