// Validates only visible Loan fields; type switching keeps hidden drafts untouched.
import type { LoanDraft, LoanFormErrors } from "@/types/Loan";
import { LOAN_CYCLE_OPTIONS, LOAN_TYPE_OPTIONS } from "@/utils/constants/loan";
import { parseDateOnly, toDateOnly } from "@/utils/date";

function isDecimal(value: string): boolean {
  return /^\d+(?:\.\d+)?$/.test(value.trim()) && Number.isFinite(Number(value));
}

export function validateLoanDraft(
  draft: LoanDraft,
  today = toDateOnly(new Date()),
  options: { allowPastPayment?: boolean } = {},
): LoanFormErrors {
  const errors: LoanFormErrors = {};
  if (!draft.loanName.trim()) errors.loanName = "Enter a loan name.";
  if (!LOAN_TYPE_OPTIONS.some((item) => item.id === draft.loanType))
    errors.loanType = "Please select a loan type.";
  if (!isDecimal(draft.totalLoanAmount) || Number(draft.totalLoanAmount) <= 0)
    errors.totalLoanAmount = "Enter a valid loan amount greater than zero.";

  if (draft.loanType === "instalment") {
    if (draft.paidAmount.trim()) {
      if (!isDecimal(draft.paidAmount) || Number(draft.paidAmount) < 0)
        errors.paidAmount = "Enter a valid paid amount, or leave it empty.";
      else if (
        !errors.totalLoanAmount &&
        Number(draft.paidAmount) > Number(draft.totalLoanAmount)
      )
        errors.paidAmount = "Paid amount cannot exceed the loan amount.";
    }
    if (
      !isDecimal(draft.instalmentAmount) ||
      Number(draft.instalmentAmount) <= 0
    )
      errors.instalmentAmount =
        "Enter an installment amount greater than zero.";
  } else if (draft.loanType === "interest") {
    if (
      !isDecimal(draft.interestPercentage) ||
      Number(draft.interestPercentage) <= 0
    )
      errors.interestPercentage =
        "Enter an interest percentage greater than zero.";
  }

  if (!parseDateOnly(draft.nextPaymentDate))
    errors.nextPaymentDate = "Please select a valid next installment date.";
  else if (!options.allowPastPayment && draft.nextPaymentDate < today)
    errors.nextPaymentDate = "Next installment must be today or later.";
  if (!LOAN_CYCLE_OPTIONS.some((item) => item.id === draft.installmentCycle))
    errors.installmentCycle = "Please select an installment cycle.";
  if (draft.endDate.trim()) {
    if (!parseDateOnly(draft.endDate))
      errors.endDate = "Please select a valid end date.";
    else if (
      parseDateOnly(draft.nextPaymentDate) &&
      draft.endDate < draft.nextPaymentDate
    )
      errors.endDate = "End date cannot be before the next installment.";
  }
  return errors;
}
