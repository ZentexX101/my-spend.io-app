// Opens Income Overview through the shared skeleton entry.
import IncomeScreen from "@/components/Income/IncomeScreen";
import TransactionOverviewRoute from "@/components/Transactions/TransactionOverviewRoute";

export default function IncomeRoute() {
  return (
    <TransactionOverviewRoute title="My Income">
      <IncomeScreen />
    </TransactionOverviewRoute>
  );
}
