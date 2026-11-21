// Read-through adapter: parent edits/deletions automatically update notification UI.
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { canManageTransactionAlerts } from "@/utils/alert";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import { useProductPreview } from "@/hooks/useProductPreview";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import {
  collectNotificationEntries,
  getNotificationStats,
} from "@/utils/notification";
import { useMemo } from "react";
import type { NotificationSource } from "@/types/Notification";
import type { ReminderSetup, ReminderChange } from "@/utils/reminder";

export function useNotificationPreview() {
  const {
    entries: expenses,
    changeReminder: changeExpense,
    loading: expensesLoading,
  } = useExpensePreview();
  const {
    entries: products,
    changeReminder: changeProduct,
    loading: productsLoading,
  } = useProductPreview();
  const {
    entries: loans,
    changeReminder: changeLoan,
    loading: loansLoading,
  } = useLoanPreview();
  const {
    entries: subscriptions,
    changeReminder: changeSubscription,
    loading: subscriptionsLoading,
  } = useSubscriptionPreview();
  const entries = useMemo(
    () =>
      collectNotificationEntries({
        expenses,
        products,
        loans,
        subscriptions,
      }),
    [expenses, products, loans, subscriptions],
  );
  const stats = useMemo(() => getNotificationStats(entries), [entries]);
  // Includes items with no reminders, so the toolbar can configure their first alert.
  const owners = useMemo(
    () =>
      [
        ...expenses
          .filter((entry) =>
            canManageTransactionAlerts("expense", entry.paymentMethod),
          )
          .map((entry) => ({
            source: "expense" as const,
            id: entry.id,
            title: entry.name,
            alert: entry.alert ?? { kind: null },
          })),
        ...products.map((entry) => ({
          source: "product" as const,
          id: entry.id,
          title: entry.name,
          alert: entry.alert,
        })),
        ...loans.map((entry) => ({
          source: "loan" as const,
          id: entry.id,
          title: entry.loanName,
          alert: entry.alert,
        })),
        ...subscriptions.map((entry) => ({
          source: "subscription" as const,
          id: entry.id,
          title: entry.serviceName,
          alert: entry.alert,
        })),
      ] satisfies {
        source: NotificationSource;
        id: string;
        title: string;
        alert: ReminderSetup;
      }[],
    [expenses, products, loans, subscriptions],
  );
  const changeReminder = (
    source: NotificationSource,
    id: string,
    change: ReminderChange,
  ) => {
    const update = {
      expense: changeExpense,
      product: changeProduct,
      loan: changeLoan,
      subscription: changeSubscription,
    }[source];
    return update(id, change);
  };
  return {
    entries,
    stats,
    owners,
    changeReminder,
    loading:
      expensesLoading ||
      productsLoading ||
      loansLoading ||
      subscriptionsLoading,
  };
}
