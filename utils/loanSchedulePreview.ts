// Shared row shape plus legacy test fixtures. Production reads real rows from loanService; it never generates these fixtures.
export interface LoanSchedulePreviewRow {
  installmentId: string;
  dueDate: string;
  amount: number;
  isPaid: boolean;
  isAvailableAtExpense: boolean;
}

// Deliberately fixed fixtures, not an amortization or interest calculation.
export function createLoanSchedulePreview(): LoanSchedulePreviewRow[] {
  return [
    "2026-12-10",
    "2027-01-10",
    "2027-02-10",
    "2027-03-10",
    "2027-04-10",
    "2027-05-10",
  ].map((dueDate, index) => ({
    installmentId: `demo-installment-${index + 1}`,
    dueDate,
    amount: 500,
    isPaid: false,
    isAvailableAtExpense: false,
  }));
}

// Pure fixture merge only. Production status writes are NOT idempotent; this helper does not protect backend writes.
export function mergeLoanSchedulePreview(
  original: LoanSchedulePreviewRow[],
  changes: LoanSchedulePreviewRow[],
): LoanSchedulePreviewRow[] {
  return original.map((row) => {
    const change = changes.find(
      (item) => item.installmentId === row.installmentId,
    );
    return {
      ...row,
      isPaid: row.isPaid || change?.isPaid === true,
      isAvailableAtExpense:
        row.isAvailableAtExpense || change?.isAvailableAtExpense === true,
    };
  });
}

export function hasLoanScheduleChanges(
  original: LoanSchedulePreviewRow[],
  draft: LoanSchedulePreviewRow[],
): boolean {
  return original.some((row) => {
    const changed = draft.find(
      (item) => item.installmentId === row.installmentId,
    );
    return Boolean(
      changed &&
      ((!row.isPaid && changed.isPaid) ||
        (!row.isAvailableAtExpense && changed.isAvailableAtExpense)),
    );
  });
}
