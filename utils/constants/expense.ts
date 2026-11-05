// Local Figma-backed options; replace through an API adapter later, not inside UI.
import type {
  ExpenseCategoryOption,
  ExpenseEventOption,
} from "@/types/Expense";

export const EXPENSE_CATEGORY_OPTIONS: ExpenseCategoryOption[] = [
  { id: "food", name: "Food & Dining", iconKey: "food" },
  { id: "transportation", name: "Transportation", iconKey: "transportation" },
  { id: "utilities", name: "Utilities", iconKey: "utilities" },
  { id: "housing", name: "Housing & Rent", iconKey: "housing" },
  { id: "health", name: "Health & Medical", iconKey: "health" },
  { id: "entertainment", name: "Entertainment", iconKey: "entertainment" },
  { id: "shopping", name: "Shopping", iconKey: "shopping" },
  { id: "education", name: "Education", iconKey: "education" },
  { id: "personal-care", name: "Personal Care", iconKey: "personal-care" },
  { id: "debt", name: "Debt Payments", iconKey: "debt" },
  { id: "loan", name: "Loan Payments", iconKey: "loan" },
  { id: "gifts", name: "Gifts & Donations", iconKey: "gifts" },
  { id: "others", name: "Others", iconKey: "others" },
];

export const FIGMA_EXPENSE_EVENTS: ExpenseEventOption[] = [
  { id: "regular", name: "Regular" },
  { id: "religious-festival", name: "Religious festival" },
  { id: "family-gathering", name: "Family Gathering" },
  { id: "weddings", name: "Weddings" },
];
// Extra fixtures test list scrolling; they are not claimed to exist in Figma.
export const TEST_EXPENSE_EVENTS: ExpenseEventOption[] = [
  { id: "birthday", name: "Birthday", isTestFixture: true },
  { id: "travel", name: "Travel", isTestFixture: true },
  { id: "office-gathering", name: "Office Gathering", isTestFixture: true },
];
export const EXPENSE_EVENT_OPTIONS = [
  ...FIGMA_EXPENSE_EVENTS,
  ...TEST_EXPENSE_EVENTS,
];
// Static preview shortcuts, not a calculated ranking or user history.
export const MOST_USED_EXPENSE_CATEGORY_NAMES = ["Food & Dining"];
export const RECENT_EXPENSE_EVENT_NAMES = ["Regular"];
