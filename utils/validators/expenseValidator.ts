// Validates Expense on Next without saving or starting Credit Card reminders.
import type { ExpenseDraft, ExpenseFormErrors } from "@/types/Transaction";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";

export function validateExpenseDraft(draft: ExpenseDraft): ExpenseFormErrors {
  // Reuse the tested decimal/date checks without making optional fields required.
  const shared = validateIncomeDraft({
    amount: draft.amount,
    date: draft.date,
    source: draft.category,
    paymentMethod: draft.paymentMethod,
    notes: draft.notes,
  });
  const errors: ExpenseFormErrors = {};
  if (!draft.name.trim()) errors.name = "Enter an expense description.";
  if (shared.amount) errors.amount = shared.amount;
  if (shared.date) errors.date = shared.date;
  if (shared.source) errors.category = "Please select a category.";
  return errors;
}
