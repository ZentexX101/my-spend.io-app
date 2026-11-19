// Defines transaction form types shared by add transaction screens.
export type TransactionType =
  | "income"
  | "expense"
  | "product"
  | "loan"
  | "subscription";

export interface ExpenseDraft {
  image?: import("@/types/Product").ProductLocalDocument | null;
  name: string;
  amount: string;
  date: string;
  category: string;
  event: string;
  paymentMethod: string;
  notes: string;
  transactionId: string;
}
export interface IncomeDraft {
  amount: string;
  date: string;
  source: string;
  paymentMethod: string;
  notes: string;
}
// Describes local preview icons and future API-backed income categories.
export type IncomeSourceIconKey =
  | "salary"
  | "investments"
  | "freelance"
  | "business"
  | "rental"
  | "others";

export interface IncomeSourceOption {
  id: string;
  name: string;
  iconKey?: IncomeSourceIconKey;
  imageUrl?: string;
  color?: string;
  insetShadow?: string;
}

// Separates local preview artwork from future backend image URLs.
export type PaymentMethodIconKey =
  | "bank"
  | "cash"
  | "credit-card"
  | "debit-card"
  | "cryptocurrency";

export interface PaymentMethodOption {
  color?: string;
  id: string;
  name: string;
  iconKey?: PaymentMethodIconKey;
  imageUrl?: string;
}

// Field-level validation messages; fields without errors are omitted.
export type IncomeFormErrors = Partial<
  Record<"amount" | "date" | "source", string>
>;

export type ExpenseFormErrors = Partial<
  Record<"name" | "amount" | "date" | "category", string>
>;
