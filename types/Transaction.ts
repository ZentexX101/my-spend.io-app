// Defines transaction form types shared by add transaction screens.
export type TransactionType =
  | "income"
  | "expense"
  | "product"
  | "loan"
  | "subscription";

export interface ExpenseDraft {
  name: string;
  amount: string;
  date: string;
  category: string;
  event: string;
  paymentMethod: string;
  notes: string;
}
export interface IncomeDraft {
  amount: string;
  date: string;
  source: string;
  paymentMethod: string;
  notes: string;
}
