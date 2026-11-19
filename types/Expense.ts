// Separates category metadata from its local artwork and future remote image URL.
import type { AlertDeliveryKind, CustomAlertDraft } from "@/types/Alert";
export type ExpenseCategoryIconKey =
  | "food"
  | "transportation"
  | "utilities"
  | "housing"
  | "health"
  | "entertainment"
  | "shopping"
  | "education"
  | "personal-care"
  | "debt"
  | "loan"
  | "gifts"
  | "others";
export interface ExpenseCategoryOption {
  id: string;
  name: string;
  iconKey?: ExpenseCategoryIconKey;
  imageUrl?: string;
  color?: string;
}
export interface ExpenseEventOption {
  id: string;
  name: string;
  isTestFixture?: boolean;
}

export type ExpenseSheetStep = "details" | "alert-selection" | "alert-config";

// Local contracts mirror the UI, not an assumed backend response/payload.
export interface ExpenseAlertSetup {
  kind: AlertDeliveryKind | null;
  custom?: CustomAlertDraft;
}

export interface ExpenseEntry {
  imageUrl?: string;
  id: string;
  name: string;
  amount: number;
  date: string;
  category: ExpenseCategoryOption;
  event: string;
  paymentMethod: string;
  transactionId: string;
  notes: string;
  alert?: ExpenseAlertSetup;
}

export interface ExpenseOverviewData {
  periodLabel: string;
  income: number;
  expense: number;
  balance: number;
  topCategories: {
    category: ExpenseCategoryOption;
    amount: number;
    changePercent: number | null;
  }[];
}
