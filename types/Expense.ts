// Separates category metadata from its local artwork and future remote image URL.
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
}
export interface ExpenseEventOption {
  id: string;
  name: string;
  isTestFixture?: boolean;
}

export type ExpenseSheetStep = "details" | "alert-selection" | "alert-config";
