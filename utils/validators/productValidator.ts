// Validates Product Details without saving, uploading or creating an Expense.
import type { ProductDraft, ProductFormErrors } from "@/types/Product";
import { parseDateOnly, toDateOnly } from "@/utils/date";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";

export function isProductCardMethod(method: string): boolean {
  return method === "Credit Card" || method === "Debit Card";
}

export function validateProductDraft(
  draft: ProductDraft,
  options: { allowExpiredWarranty?: boolean } = {},
): ProductFormErrors {
  const shared = validateIncomeDraft({
    amount: draft.price,
    date: draft.warrantyStartDate,
    source: draft.category,
    paymentMethod: draft.paymentMethod,
    notes: draft.shopDetails,
  });

  const errors: ProductFormErrors = {};

  if (!draft.name.trim()) errors.name = "Enter a product name.";
  if (shared.amount) errors.price = shared.amount;
  if (shared.source) errors.category = "Please select a product category.";
  if (shared.date) errors.warrantyStartDate = shared.date;

  const end = parseDateOnly(draft.warrantyEndDate);

  if (!end) {
    errors.warrantyEndDate = "Please select a valid warranty end date.";
  } else if (
    !options.allowExpiredWarranty &&
    draft.warrantyEndDate < toDateOnly(new Date())
  ) {
    errors.warrantyEndDate = "Warranty end must be today or later.";
  } else if (
    parseDateOnly(draft.warrantyStartDate) &&
    draft.warrantyEndDate < draft.warrantyStartDate
  ) {
    errors.warrantyEndDate = "Warranty end cannot be before its start.";
  }

  if (
    isProductCardMethod(draft.paymentMethod) &&
    draft.cardLastDigits.trim() &&
    !/^\d{3,4}$/.test(draft.cardLastDigits.trim())
  ) {
    errors.cardLastDigits = "Enter only the last 3 or 4 digits.";
  }

  return errors;
}
