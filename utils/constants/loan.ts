// Stable local Loan options; cycle month counts match the office Add form.
import type {
  LoanCycle,
  LoanDraft,
  LoanSheetStep,
  LoanType,
} from "@/types/Loan";
import { toDateOnly } from "@/utils/date";

export const LOAN_PREVIOUS_STEP: Record<LoanSheetStep, LoanSheetStep> = {
  details: "details",
  "alert-selection": "details",
  "alert-config": "alert-selection",
};

export const LOAN_TYPE_OPTIONS: { id: LoanType; name: string }[] = [
  { id: "instalment", name: "Installment" },
  { id: "interest", name: "Interest" },
];

export const LOAN_CYCLE_OPTIONS: {
  id: LoanCycle;
  name: string;
  months: number;
}[] = [
  { id: "monthly", name: "Monthly", months: 1 },
  { id: "quarterly", name: "Quarterly", months: 3 },
  { id: "half-yearly", name: "Half Yearly", months: 6 },
  { id: "yearly", name: "Yearly", months: 12 },
];

export function createInitialLoanDraft(): LoanDraft {
  return {
    loanName: "",
    loanType: "instalment",
    totalLoanAmount: "",
    paidAmount: "",
    instalmentAmount: "",
    interestPercentage: "",
    nextPaymentDate: toDateOnly(new Date()),
    installmentCycle: "monthly",
    // Optional expiry must not silently become today, as it does in the office app.
    endDate: "",
  };
}
