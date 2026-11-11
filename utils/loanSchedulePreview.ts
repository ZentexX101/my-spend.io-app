// Demo schedule adapter only: the API will supply actual dates, amounts and statuses.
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

// Keep dates/amounts authoritative to the fixture. Like the office API, saved flags
// can only turn on; repeated Update calls are harmless and cannot duplicate records.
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
