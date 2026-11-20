// Validates Subscription details without saving or scheduling reminders.
import type {
  SubscriptionDraft,
  SubscriptionFormErrors,
} from "@/types/Subscription";
import { BILLING_FREQUENCY_OPTIONS } from "@/utils/constants/subscription";
import { parseDateOnly, toDateOnly } from "@/utils/date";

export function validateSubscriptionDraft(
  draft: SubscriptionDraft,
  today = toDateOnly(new Date()),
  options: {
    allowPastBilling?: boolean;
    existingCycle?: string;
    existingEndDate?: string;
  } = {},
): SubscriptionFormErrors {
  const errors: SubscriptionFormErrors = {};
  const amountText = draft.amount.trim();
  const amount = Number(amountText);

  if (!draft.serviceName.trim()) errors.serviceName = "Enter a service name.";
  if (!draft.category.trim())
    errors.category = "Please select a subscription category.";
  if (
    draft.billingFrequency !== options.existingCycle &&
    !BILLING_FREQUENCY_OPTIONS.some(
      (option) => option.id === draft.billingFrequency,
    )
  ) {
    errors.billingFrequency = "Please select a billing frequency.";
  }

  if (!amountText) {
    errors.amount = "Enter an amount.";
  } else if (
    !/^\d+(?:\.\d+)?$/.test(amountText) ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    errors.amount = "Enter a valid amount greater than zero.";
  }

  const start = parseDateOnly(draft.startDate);
  const next = parseDateOnly(draft.nextBillingDate);
  const end = parseDateOnly(draft.endDate);

  if (!start) errors.startDate = "Please select a valid start date.";
  if (!next) {
    errors.nextBillingDate = "Please select a valid next billing date.";
  } else if (!options.allowPastBilling && draft.nextBillingDate < today) {
    errors.nextBillingDate = "Next billing must be today or later.";
  } else if (start && draft.nextBillingDate < draft.startDate) {
    errors.nextBillingDate = "Next billing cannot be before the start.";
  }

  // Blank is resolved by the backend. Preserve an unchanged returned fallback even when it precedes the start.
  if (draft.endDate.trim()) {
    if (!end) {
      errors.endDate = "Please select a valid end date.";
    } else if (
      start &&
      draft.endDate < draft.startDate &&
      draft.endDate !== options.existingEndDate
    ) {
      errors.endDate = "End date cannot be before the start.";
    }
  }

  if (
    draft.paymentMethod === "Credit Card" &&
    draft.cardLastDigits.trim() &&
    !/^\d{3}$/.test(draft.cardLastDigits.trim())
  ) {
    errors.cardLastDigits = "Enter only the last 3 digits.";
  }
  return errors;
}
