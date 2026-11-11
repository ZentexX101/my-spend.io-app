// UI reminder records derived from parent transactions, not a backend alarm schema.
import type { ExpenseCategoryOption, ExpenseEntry } from "@/types/Expense";
import type { LoanEntry, LoanType } from "@/types/Loan";
import type { ProductCategoryOption, ProductEntry } from "@/types/Product";
import type {
  SubscriptionCategoryOption,
  SubscriptionEntry,
} from "@/types/Subscription";

export type NotificationSource =
  | "expense"
  | "product"
  | "loan"
  | "subscription";
export type NotificationChannel = "Call" | "SMS" | "Email";
export interface NotificationFilters {
  startDate: string;
  endDate: string;
  categories: string[];
  method: string;
}
export interface NotificationSources {
  expenses: ExpenseEntry[];
  products: ProductEntry[];
  loans: LoanEntry[];
  subscriptions: SubscriptionEntry[];
}

interface NotificationBase {
  id: string;
  parentId: string;
  rowId: string | null;
  title: string;
  date: string | null;
  time: string | null;
  scheduledAt: number | null;
  message: string;
  channels: NotificationChannel[];
  defaultSchedule: boolean;
}

export type NotificationEntry = NotificationBase &
  (
    | { source: "expense"; category: ExpenseCategoryOption }
    | { source: "product"; category: ProductCategoryOption }
    | { source: "subscription"; category: SubscriptionCategoryOption }
    | { source: "loan"; loanType: LoanType }
  );

export interface NotificationSection {
  key: NotificationSource;
  title: string;
  total: number;
  data: NotificationEntry[];
}
