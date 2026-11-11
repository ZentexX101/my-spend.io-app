// Opens the shared reminder overview with the tested skeleton/Back-safe route wrapper.
import NotificationScreen from "@/components/Notification/NotificationScreen";
import TransactionOverviewRoute from "@/components/Transactions/TransactionOverviewRoute";

export default function NotificationRoute() {
  return (
    <TransactionOverviewRoute title="Notification">
      <NotificationScreen />
    </TransactionOverviewRoute>
  );
}
