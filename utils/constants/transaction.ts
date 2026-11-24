// Stores display data for the add transaction type selector.
import { toDateOnly } from "@/utils/date";
import type {
  ExpenseDraft,
  IncomeDraft,
  IncomeSourceOption,
  PaymentMethodOption,
  TransactionType,
} from "@/types/Transaction";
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

export const INITIAL_EXPENSE_DRAFT: ExpenseDraft = {
  name: "",
  amount: "",
  date: "",
  category: "Food & Dining",
  event: "Regular",
  paymentMethod: "Cash",
  notes: "",
  transactionId: "",
};

// Resolve today when a new draft opens, rather than when this module is loaded.
export function createInitialExpenseDraft(): ExpenseDraft {
  return { ...INITIAL_EXPENSE_DRAFT, date: toDateOnly(new Date()) };
}

export const INITIAL_INCOME_DRAFT: IncomeDraft = {
  amount: "",
  date: "",
  source: "Salary",
  paymentMethod: "Cash",
  notes: "",
};

export function createInitialIncomeDraft(): IncomeDraft {
  return { ...INITIAL_INCOME_DRAFT, date: toDateOnly(new Date()) };
}

// Dummy categories for the Source selector's visual/interaction checkpoint.
export const INCOME_SOURCE_OPTIONS: IncomeSourceOption[] = [
  {
    id: "salary",
    name: "Salary",
    iconKey: "salary",
    color: "#FFF0B2",
    insetShadow: "inset 0px 2px 8px rgba(255,149,0,0.48)",
  },
  {
    id: "investments",
    name: "Investments & Dividends",
    iconKey: "investments",
    color: "#C3FFC5",
    insetShadow: "inset 0px 2px 8px rgba(21,250,0,0.48)",
  },
  {
    id: "freelance",
    name: "Freelance / Gig",
    iconKey: "freelance",
    color: "#FFE5FA",
    insetShadow: "inset 0px 2px 6px rgba(242,0,255,0.38)",
  },
  {
    id: "business",
    name: "Business Income",
    iconKey: "business",
    color: "#C7E5FF",
    insetShadow: "inset 0px 2px 8px rgba(42,166,255,0.25)",
  },
  {
    id: "rental",
    name: "Rental Income",
    iconKey: "rental",
    color: "#D8FFFC",
    insetShadow: "inset 0px 2px 10px rgba(92,255,209,0.4)",
  },
  {
    id: "others",
    name: "Others",
    iconKey: "others",
    color: "#C6B4FF",
    insetShadow: "inset 0px 4px 4px rgba(183,62,253,0.25)",
  },
];

// Salary is a fixed preview shortcut, not a calculated usage ranking.
export const MOST_USED_INCOME_SOURCE_NAMES = ["Salary"];

// Local preview options; the picker accepts the same shape from an API later.
export const PAYMENT_METHOD_OPTIONS: PaymentMethodOption[] = [
  { id: "bank", name: "Bank", iconKey: "bank" },
  { id: "cash", name: "Cash", iconKey: "cash" },
  { id: "credit-card", name: "Credit Card", iconKey: "credit-card" },
  { id: "debit-card", name: "Debit Card", iconKey: "debit-card" },
  {
    id: "cryptocurrency",
    name: "Cryptocurrency",
    iconKey: "cryptocurrency",
  },
];
