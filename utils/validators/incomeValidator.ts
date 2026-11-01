// Validates local Income drafts before allowing the review step.
import type { IncomeDraft, IncomeFormErrors } from "@/types/Transaction";
import { parseDateOnly, toDateOnly } from "@/utils/date";

export function validateIncomeDraft(draft: IncomeDraft): IncomeFormErrors {
  const errors: IncomeFormErrors = {};
  const amountText = draft.amount.trim();
  const amount = Number(amountText);

  if (!amountText) {
    errors.amount = "Enter an amount.";
  } else if (
    !/^\d+(?:\.\d+)?$/.test(amountText) ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    errors.amount = "Enter a valid amount greater than zero.";
  }

  if (!draft.date.trim()) {
    errors.date = "Please select a date.";
  } else if (!parseDateOnly(draft.date)) {
    errors.date = "Please select a valid date.";
  } else if (draft.date > toDateOnly(new Date())) {
    errors.date = "Date cannot be in the future.";
  }

  if (!draft.source.trim()) {
    errors.source = "Please select a source.";
  }

  return errors;
}
