// Opens Expense Overview through the shared skeleton entry.
import ExpenseScreen from "@/components/Expense/ExpenseScreen";
import TransactionOverviewRoute from "@/components/Transactions/TransactionOverviewRoute";

export default function ExpenseRoute() {
  return (
    <TransactionOverviewRoute title="My Expense">
      <ExpenseScreen />
    </TransactionOverviewRoute>
  );
}
