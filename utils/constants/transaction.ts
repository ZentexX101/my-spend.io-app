// Stores display data for the add transaction type selector.
import type { IncomeDraft, TransactionType } from "@/types/Transaction";

export const TRANSACTION_TYPES: {
  label: string;
  value: TransactionType;
}[] = [
  { label: "Income", value: "income" },
  { label: "Expense", value: "expense" },
  { label: "Product", value: "product" },
  { label: "Loan", value: "loan" },
  { label: "Subscription", value: "subscription" },
];

export const INITIAL_EXPENSE_DRAFT = {
  name: "",
  amount: "",
  date: "Today",
  category: "",
  event: "Regular",
  paymentMethod: "",
  notes: "",
};

export const INITIAL_INCOME_DRAFT: IncomeDraft = {
  amount: "",
  date: "",
  source: "Salary",
  paymentMethod: "Cash",
  notes: "",
};
