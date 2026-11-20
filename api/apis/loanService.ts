// Loan JSON transport/DTOs. The backend alone generates installments and records linked Expenses.
import api from "@/utils/api";
import { unpack } from "./catalogService";
import { parseDateOnly } from "@/utils/date";
import { getErrorMessage } from "@/utils/errrorHandler";
import type { LoanDraft, LoanEntry, LoanSubmission } from "@/types/Loan";
import type { LoanSchedulePreviewRow } from "@/utils/loanSchedulePreview";
export interface LoanRecord {
  loanId: string;
  loanName: string;
  loanType: "instalment" | "interest";
  totalLoanAmount: number;
  paidAmount: number;
  instalmentAmount?: number;
  interestPercentage?: number;
  nextPaymentDate: string;
  paymentCycle: number;
  endDate?: string | null;
  description?: string | null;
  createdAt?: string;
  paymentSchedule?: LoanSchedulePreviewRow[] | null;
}
const CYCLES = {
  monthly: 1,
  quarterly: 3,
  "half-yearly": 6,
  yearly: 12,
} as const;
export function validateLoanRecord(row: LoanRecord) {
  if (
    !row?.loanId ||
    !row.loanName ||
    !["instalment", "interest"].includes(row.loanType) ||
    !Number.isFinite(row.totalLoanAmount) ||
    !Number.isFinite(row.paidAmount) ||
    ![1, 3, 6, 12].includes(row.paymentCycle) ||
    !parseDateOnly(row.nextPaymentDate?.slice(0, 10)) ||
    (row.endDate && !parseDateOnly(row.endDate.slice(0, 10)))
  )
    throw Error("Invalid Loan response.");
  if (row.loanType === "instalment" && !Array.isArray(row.paymentSchedule))
    throw Error("Invalid Loan schedule.");
  const ids = new Set<string>();
  for (const inst of row.paymentSchedule || []) {
    if (
      !inst.installmentId ||
      ids.has(inst.installmentId) ||
      !parseDateOnly(inst.dueDate?.slice(0, 10)) ||
      !Number.isFinite(inst.amount) ||
      typeof inst.isPaid !== "boolean" ||
      typeof inst.isAvailableAtExpense !== "boolean"
    )
      throw Error("Invalid Loan installment.");
    ids.add(inst.installmentId);
  }
  return row;
}
function matchingLoan(row: LoanRecord, id: string) {
  validateLoanRecord(row);
  if (row.loanId !== id) throw Error("Loan response identity did not match.");
  return row;
}
export function loanRecord(row: LoanRecord): LoanEntry {
  validateLoanRecord(row);
  return {
    id: row.loanId,
    loanName: row.loanName,
    loanType: row.loanType,
    totalLoanAmount: row.totalLoanAmount,
    paidAmount: row.paidAmount,
    instalmentAmount: row.instalmentAmount,
    interestPercentage: row.interestPercentage,
    nextPaymentDate: row.nextPaymentDate.slice(0, 10),
    endDate: row.endDate?.slice(0, 10) || "",
    installmentCycle: (Object.keys(CYCLES) as (keyof typeof CYCLES)[]).find(
      (key) => CYCLES[key] === row.paymentCycle,
    )!,
    createdAt: Date.parse(row.createdAt || row.nextPaymentDate),
    paymentSchedule: (row.paymentSchedule || []).map((inst) => ({
      ...inst,
      dueDate: inst.dueDate.slice(0, 10),
    })),
    alert: { kind: null },
  };
}
export async function getLoanCollection(account: string, signal?: AbortSignal) {
  // This route is unpaginated. Do not invent page counts or send its currently broken date-range parameters.
  const data = unpack<{ loans: LoanRecord[] }>(
    (
      await api.get("/loan/single-user-loans/" + encodeURIComponent(account), {
        signal,
      })
    ).data,
  );
  if (!Array.isArray(data?.loans)) throw Error("Invalid Loan list.");
  return data.loans.map(validateLoanRecord);
}
export async function getLoan(id: string, signal?: AbortSignal) {
  return matchingLoan(
    unpack<LoanRecord>(
      (await api.get("/loan/get-loan/" + encodeURIComponent(id), { signal }))
        .data,
    ),
    id,
  );
}
export function loanPayload(d: LoanDraft) {
  return {
    loanName: d.loanName.trim(),
    loanType: d.loanType,
    totalLoanAmount: Number(d.totalLoanAmount),
    ...(d.loanType === "instalment"
      ? {
          paidAmount: Number(d.paidAmount || 0),
          instalmentAmount: Number(d.instalmentAmount),
        }
      : { interestPercentage: Number(d.interestPercentage) }),
    nextPaymentDate: d.nextPaymentDate + "T00:00:00.000Z",
    paymentCycle: CYCLES[d.installmentCycle],
    endDate: d.endDate ? d.endDate + "T00:00:00.000Z" : null,
  };
}
export function loanChanges(draft: LoanDraft, original: LoanDraft) {
  const next = loanPayload(draft),
    before = loanPayload(original);
  // Unchanged loanType/date/cycle/amount must not trigger backend schedule regeneration; preserve explicit zero/null.
  return Object.fromEntries(
    Object.entries(next).filter(
      ([key, value]) => value !== (before as Record<string, unknown>)[key],
    ),
  );
}
export async function saveLoan(
  input: LoanSubmission,
  id?: string,
  original?: LoanDraft,
) {
  if (id && !original) throw Error("Reload saved Loan before editing.");
  const body =
    id && original
      ? loanChanges(input.draft, original)
      : loanPayload(input.draft);
  if (id && !Object.keys(body).length) return getLoan(id);
  const row = validateLoanRecord(
    unpack<LoanRecord>(
      (
        await (id
          ? api.put("/loan/update-loan/" + encodeURIComponent(id), body)
          : api.post("/loan/create-loan", body))
      ).data,
    ),
  );
  return id ? matchingLoan(row, id) : row;
}
export async function removeLoan(id: string) {
  return matchingLoan(
    unpack<LoanRecord>(
      (await api.delete("/loan/delete-loan/" + encodeURIComponent(id))).data,
    ),
    id,
  );
}
export async function getLoanExpenses(id: string) {
  const rows = unpack<unknown[]>(
    (await api.get("/expense/get-expense-of/" + encodeURIComponent(id))).data,
  );
  if (!Array.isArray(rows)) throw Error("Unable to verify linked Expenses.");
  return rows;
}
export class LoanScheduleError extends Error {
  constructor(
    message: string,
    public current: LoanRecord | null,
  ) {
    super(message);
    this.name = "LoanScheduleError";
  }
}
export async function commitLoanSchedule(
  id: string,
  baseline: LoanSchedulePreviewRow[],
  draft: LoanSchedulePreviewRow[],
  publish: (row: LoanRecord) => void,
  active = () => true,
) {
  const ensure = () => {
    if (!active()) throw Error("Your account has changed.");
  };
  ensure();
  let current = await getLoan(id);
  ensure();
  publish(current);
  const selected = baseline
    .map((row) => ({
      row,
      change: draft.find((d) => d.installmentId === row.installmentId),
    }))
    .filter(
      ({ row, change }) =>
        change &&
        ((!row.isPaid && change.isPaid) ||
          (!row.isAvailableAtExpense && change.isAvailableAtExpense)),
    );
  for (const { row, change } of selected) {
    ensure();
    const saved = current.paymentSchedule?.find(
      (inst) => inst.installmentId === row.installmentId,
    );
    if (
      !saved ||
      saved.amount !== row.amount ||
      saved.dueDate.slice(0, 10) !== row.dueDate.slice(0, 10)
    )
      throw new LoanScheduleError(
        "Schedule changed. Review the refreshed schedule before Update.",
        current,
      );
    const paid = !row.isPaid && change!.isPaid && !saved.isPaid;
    const expense =
      !row.isAvailableAtExpense &&
      change!.isAvailableAtExpense &&
      !saved.isAvailableAtExpense;
    if (!paid && !expense) continue;
    try {
      // One request per changed installment; no repeated confirmed flags, auto retry, compensation or frontend Expense POST.
      current = validateLoanRecord(
        unpack<LoanRecord>(
          (
            await api.put("/loan/update-loan-status", {
              loanId: id,
              installmentId: row.installmentId,
              ...(paid ? { isPaidChecked: true } : {}),
              ...(expense ? { isAvailableAtExpense: true } : {}),
            })
          ).data,
        ),
      );
      ensure();
      matchingLoan(current, id);
      publish(current);
      const updated = current.paymentSchedule?.find(
        (inst) => inst.installmentId === row.installmentId,
      );
      if (
        !updated ||
        (paid && !updated.isPaid) ||
        (expense && !updated.isAvailableAtExpense)
      )
        throw Error("Requested status was not confirmed.");
    } catch (error) {
      ensure();
      // A status call may save Paid/Expense flag before its internal Expense POST fails. Read both sources, never infer linkage from that flag.
      const [loan, expenses] = await Promise.allSettled([
        getLoan(id),
        getLoanExpenses(id),
      ]);
      ensure();
      const fresh = loan.status === "fulfilled" ? loan.value : null;
      if (fresh) publish(fresh);
      throw new LoanScheduleError(
        getErrorMessage(error, "Schedule update could not be confirmed.") +
          " No automatic retry was made. " +
          (fresh
            ? "Current schedule reloaded. "
            : "Refresh the schedule before another Update. ") +
          "An Add to Expense flag alone does not confirm an Expense. Check Expense Log before selecting further actions." +
          (expenses.status === "rejected"
            ? " Linked Expenses could not be read."
            : ""),
        fresh,
      );
    }
  }
  return current;
}
