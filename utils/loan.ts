// Pure Loan saving/summary adapters; no schedule generation, Expense creation or API calls.
import type {
  LoanAlertSetup,
  LoanDraft,
  LoanEntry,
  LoanSubmission,
  LoanType,
} from "@/types/Loan";
import type { IncomeLogFilters } from "@/types/Income";
import { LOAN_CYCLE_OPTIONS, LOAN_TYPE_OPTIONS } from "@/utils/constants/loan";
import { hasCustomAlertErrors, validateCustomAlertDraft } from "@/utils/alert";
import { parseDateOnly, toDateOnly } from "@/utils/date";
import { validateLoanDraft } from "@/utils/validators/loanValidator";

export function assertValidLoanSubmission(
  input: LoanSubmission,
  now = new Date(),
  original?: LoanEntry,
) {
  if (
    Object.keys(
      validateLoanDraft(input.draft, toDateOnly(now), {
        allowPastPayment:
          original?.nextPaymentDate === input.draft.nextPaymentDate,
      }),
    ).length
  )
    throw new Error("Please review the required Loan fields and dates.");
  // An unrelated edit must not force rescheduling already-saved, unchanged reminders.
  const unchangedCustom =
    original?.alert.kind === "custom" &&
    JSON.stringify(original.alert.custom) ===
      JSON.stringify(input.alert.custom);
  if (
    input.alert.kind === "custom" &&
    (!input.alert.custom ||
      (!unchangedCustom &&
        hasCustomAlertErrors(
          validateCustomAlertDraft(input.alert.custom, now),
        )))
  )
    throw new Error("Please review your reminder dates, times and channels.");
}

export function loanEntryToDraft(entry: LoanEntry): LoanDraft {
  return {
    loanName: entry.loanName,
    loanType: entry.loanType,
    totalLoanAmount: String(entry.totalLoanAmount),
    paidAmount: entry.loanType === "instalment" ? String(entry.paidAmount) : "",
    instalmentAmount:
      entry.instalmentAmount === undefined
        ? ""
        : String(entry.instalmentAmount),
    interestPercentage:
      entry.interestPercentage === undefined
        ? ""
        : String(entry.interestPercentage),
    nextPaymentDate: entry.nextPaymentDate,
    installmentCycle: entry.installmentCycle,
    endDate: entry.endDate,
  };
}

export function applyLoanDraft(
  original: LoanEntry,
  input: LoanSubmission,
  now = new Date(),
): LoanEntry {
  assertValidLoanSubmission(input, now, original);
  return createLoanSnapshot(original.id, input, original.createdAt);
}

export function createLoanSnapshot(
  id: string,
  input: LoanSubmission,
  createdAt = Date.now(),
): LoanEntry {
  const { draft, alert } = input;
  return {
    id,
    createdAt,
    loanName: draft.loanName.trim(),
    loanType: draft.loanType,
    totalLoanAmount: Number(draft.totalLoanAmount),
    paidAmount:
      draft.loanType === "instalment" ? Number(draft.paidAmount || 0) : 0,
    ...(draft.loanType === "instalment"
      ? { instalmentAmount: Number(draft.instalmentAmount) }
      : { interestPercentage: Number(draft.interestPercentage) }),
    nextPaymentDate: draft.nextPaymentDate,
    installmentCycle: draft.installmentCycle,
    endDate: draft.endDate,
    alert: {
      kind: alert.kind,
      ...(alert.kind === "custom" && alert.custom
        ? {
            custom: {
              ...alert.custom,
              rows: alert.custom.rows.map((row) => ({ ...row })),
            },
          }
        : {}),
    },
  };
}

export function getLoanAlertLabel(alert: LoanAlertSetup): string {
  if (alert.kind === "email") return "Default Alert";
  if (alert.kind !== "custom") return "No alert selected";
  const rows = alert.custom?.rows ?? [];
  if (rows.some((row) => row.email))
    return `Alerts (${getLoanChannels(alert).join(" & ")})`;
  const call = rows.some((row) => row.call);
  const sms = rows.some((row) => row.sms);
  return call && sms
    ? "Custom Alert (Call & SMS)"
    : call
      ? "Custom Alert (Call Only)"
      : sms
        ? "Custom Alert (SMS Only)"
        : "Custom Alert";
}

export function isLoanCompleted(entry: LoanEntry): boolean {
  return (
    entry.loanType === "instalment" &&
    entry.totalLoanAmount > 0 &&
    entry.paidAmount >= entry.totalLoanAmount
  );
}

export function getLoanPaidPercent(entry: LoanEntry): number {
  const percent =
    entry.totalLoanAmount > 0
      ? (entry.paidAmount / entry.totalLoanAmount) * 100
      : 0;
  return Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
}

export function getLoanNextPaymentAmount(entry: LoanEntry): number | null {
  if (isLoanCompleted(entry)) return 0;
  // Real installment rows carry the final smaller remainder; never replace it with a fixed form installment.
  if (entry.loanType === "instalment" && entry.paymentSchedule) {
    const unpaid = entry.paymentSchedule
      .filter((row) => !row.isPaid)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return (
      (unpaid.find((row) => row.dueDate === entry.nextPaymentDate) || unpaid[0])
        ?.amount ?? 0
    );
  }
  // Mirrors the office card, NOT an APR, compound-interest or amortization calculation.
  const amount =
    entry.loanType === "instalment"
      ? entry.instalmentAmount
      : (entry.totalLoanAmount / 100) * (entry.interestPercentage ?? 0);
  return typeof amount === "number" && Number.isFinite(amount) ? amount : null;
}

export function getLoanChannels(
  alert: LoanAlertSetup,
): ("Call" | "SMS" | "Email")[] {
  if (alert.kind === "email") return ["Email"];
  if (alert.kind !== "custom" || !alert.custom) return [];
  const channels: ("Call" | "SMS" | "Email")[] = [];
  if (alert.custom.rows.some((row) => row.call)) channels.push("Call");
  if (alert.custom.rows.some((row) => row.sms)) channels.push("SMS");
  if (alert.custom.rows.some((row) => row.email)) channels.push("Email");
  return channels;
}

export function filterLoanEntries(
  entries: LoanEntry[],
  filters: IncomeLogFilters,
  search: string,
): LoanEntry[] {
  const query = search.trim().toLowerCase();
  return entries
    .filter((entry) => {
      const type =
        LOAN_TYPE_OPTIONS.find((option) => option.id === entry.loanType)
          ?.name ?? "";
      const cycle =
        LOAN_CYCLE_OPTIONS.find(
          (option) => option.id === entry.installmentCycle,
        )?.name ?? "";
      const text = [
        entry.loanName,
        type,
        cycle,
        isLoanCompleted(entry) ? "Completed" : "Ongoing",
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!query || text.includes(query)) &&
        (!filters.startDate || entry.nextPaymentDate >= filters.startDate) &&
        (!filters.endDate || entry.nextPaymentDate <= filters.endDate) &&
        (!filters.categories.length || filters.categories.includes(type))
      );
      // No Payment Method field exists on Loan; don't invent a method restriction.
    })
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export function buildLoanOverview(
  entries: LoanEntry[],
  today = toDateOnly(new Date()),
) {
  const upcoming =
    entries
      .filter(
        (entry) =>
          !isLoanCompleted(entry) &&
          parseDateOnly(entry.nextPaymentDate) &&
          entry.nextPaymentDate >= today &&
          (!entry.endDate || entry.nextPaymentDate <= entry.endDate),
      )
      .sort(
        (a, b) =>
          a.nextPaymentDate.localeCompare(b.nextPaymentDate) ||
          b.createdAt - a.createdAt,
      )[0] ?? null;
  return {
    totalLoan: entries.reduce((sum, entry) => sum + entry.totalLoanAmount, 0),
    highestLoan: entries.reduce(
      (highest, entry) => Math.max(highest, entry.totalLoanAmount),
      0,
    ),
    upcoming,
  };
}

export function groupLoanEntries(
  entries: LoanEntry[],
  collapsed: LoanType[] = [],
) {
  return LOAN_TYPE_OPTIONS.flatMap((type) => {
    const group = entries.filter((entry) => entry.loanType === type.id);
    return group.length
      ? [
          {
            key: type.id,
            title: `Loan Type: ${type.name}`,
            count: group.length,
            data: collapsed.includes(type.id) ? [] : group,
          },
        ]
      : [];
  });
}
