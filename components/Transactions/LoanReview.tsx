// Uses the shared fixed-action summary page; the parent controls Submit and Back.
import LoanSummary from "@/components/Loan/LoanSummary";
import TransactionSummaryPage from "@/components/Transactions/TransactionSummaryPage";
import type { LoanSubmission } from "@/types/Loan";

export default function LoanReview({
  input,
  submitted,
  submitting = false,
  onBack,
  onSubmit,
  onHome,
  onAddExpense,
}: {
  input: LoanSubmission;
  submitted: boolean;
  submitting?: boolean;
  onBack: () => void;
  onSubmit: () => void;
  onHome: () => void;
  onAddExpense: () => void;
}) {
  return (
    <TransactionSummaryPage
      title="Track Your Loan"
      disabled={submitting}
      primaryLabel={
        submitting ? "Saving..." : submitted ? "View Loans" : "Submit"
      }
      onPrimary={onSubmit}
      onBack={onBack}
      onHome={onHome}
      onAddExpense={onAddExpense}
    >
      <LoanSummary draft={input.draft} alert={input.alert} />
    </TransactionSummaryPage>
  );
}
