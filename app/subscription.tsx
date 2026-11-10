// Opens Subscription Overview through the existing skeleton/Back-safe entry.
import SubscriptionScreen from "@/components/Subscription/SubscriptionScreen";
import TransactionOverviewRoute from "@/components/Transactions/TransactionOverviewRoute";
export default function SubscriptionRoute() {
  return (
    <TransactionOverviewRoute title="Subscription">
      <SubscriptionScreen />
    </TransactionOverviewRoute>
  );
}
