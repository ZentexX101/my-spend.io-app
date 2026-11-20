// Reviews the same preserved Subscription draft; only Submit saves the server record.
import SubscriptionSummary from "@/components/Subscription/SubscriptionSummary";
import TransactionSummaryPage from "@/components/Transactions/TransactionSummaryPage";
import type { SubscriptionSubmission } from "@/types/Subscription";
export default function SubscriptionReview({
  input,
  submitted,
  submitting = false,
  onBack,
  onSubmit,
  onHome,
  onAddExpense,
}: {
  input: SubscriptionSubmission;
  submitted: boolean;
  submitting?: boolean;
  onBack: () => void;
  onSubmit: () => void;
  onHome: () => void;
  onAddExpense: () => void;
}) {
  return (
    <TransactionSummaryPage
      title="Add a New Subscription"
      onBack={onBack}
      onHome={onHome}
      onAddExpense={onAddExpense}
      disabled={submitting}
      primaryLabel={
        submitting ? "Saving..." : submitted ? "View Subscriptions" : "Submit"
      }
      onPrimary={onSubmit}
    >
      <SubscriptionSummary draft={input.draft} alert={input.alert} />
    </TransactionSummaryPage>
  );
}
