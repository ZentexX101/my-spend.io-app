// Opens the Loan overview with the accepted shared skeleton and Back handling.
import LoanScreen from "@/components/Loan/LoanScreen";
import TransactionOverviewRoute from "@/components/Transactions/TransactionOverviewRoute";

export default function LoanRoute() {
  return (
    <TransactionOverviewRoute title="Loan Track">
      <LoanScreen />
    </TransactionOverviewRoute>
  );
}
