// Contracts for the local Loan details draft; no repayment schedule or API payload yet.
import type { AlertDeliveryKind, CustomAlertDraft } from "@/types/Alert";

export type LoanType = "instalment" | "interest";
export type LoanSheetStep = "details" | "alert-selection" | "alert-config";
export interface LoanAlertSetup {
  kind: AlertDeliveryKind | null;
  custom?: CustomAlertDraft;
}
export type LoanCycle = "monthly" | "quarterly" | "half-yearly" | "yearly";

export interface LoanDraft {
  loanName: string;
  loanType: LoanType;
  totalLoanAmount: string;
  paidAmount: string;
  instalmentAmount: string;
  interestPercentage: string;
  nextPaymentDate: string;
  installmentCycle: LoanCycle;
  endDate: string;
}

export type LoanDraftChange = <K extends keyof LoanDraft>(
  field: K,
  value: LoanDraft[K],
) => void;
export type LoanFormErrors = Partial<Record<keyof LoanDraft, string>>;

export interface LoanSubmission {
  draft: LoanDraft;
  alert: LoanAlertSetup;
}

// Only active type-specific amounts enter saved state; hidden drafts remain in the form.
export interface LoanEntry {
  paymentSchedule?: import("@/utils/loanSchedulePreview").LoanSchedulePreviewRow[];
  id: string;
  createdAt: number;
  loanName: string;
  loanType: LoanType;
  totalLoanAmount: number;
  paidAmount: number;
  instalmentAmount?: number;
  interestPercentage?: number;
  nextPaymentDate: string;
  installmentCycle: LoanCycle;
  endDate: string;
  alert: LoanAlertSetup;
}
