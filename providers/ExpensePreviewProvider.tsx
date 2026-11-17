import { useCatalogOptions } from "@/providers/CatalogProvider";
// Owns session-only Expense records shared by Submit, Overview, Edit and Details.
import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { ExpenseAlertSetup, ExpenseEntry } from "@/types/Expense";
import type { ExpenseDraft } from "@/types/Transaction";
import { EXPENSE_CATEGORY_OPTIONS as DEFAULT_EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { applyExpenseDraft, applyExpenseEdit } from "@/utils/expense";
import { canManageTransactionAlerts } from "@/utils/alert";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";

interface ExpensePreviewValue {
  entries: ExpenseEntry[];
  addExpense: (draft: ExpenseDraft, alert: ExpenseAlertSetup) => string;
  updateExpense: (
    id: string,
    draft: ExpenseDraft,
    reminderChange?: ReminderChange,
  ) => void;
  deleteExpense: (id: string) => void;
  changeReminder: (id: string, change: ReminderChange) => void;
}
export const ExpensePreviewContext = createContext<
  ExpensePreviewValue | undefined
>(undefined);

export function ExpensePreviewProvider({ children }: { children: ReactNode }) {
  const EXPENSE_CATEGORY_OPTIONS = useCatalogOptions("Expense", DEFAULT_EXPENSE_CATEGORY_OPTIONS);
  // Start empty so Figma's empty state is real; Submit creates testable local data.
  const [entries, setEntries] = useState<ExpenseEntry[]>([]);
  const nextId = useRef(1);
  const changeReminder = useCallback(
    (id: string, change: ReminderChange) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original) throw new Error("This Expense is no longer available.");
      const alert = applyReminderChange(original.alert, change);
      if (
        !canManageTransactionAlerts("expense", original.paymentMethod) &&
        alert.kind !== null
      )
        throw new Error("Alerts are available only for Credit Card expenses.");
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, alert } : entry)),
      );
    },
    [entries],
  );
  const addExpense = useCallback(
    (draft: ExpenseDraft, alert: ExpenseAlertSetup) => {
      // Revalidate timed reminders on Submit, even after time spent on Review.
      if (alert.kind === "custom") {
        alert = applyReminderChange(
          { kind: null },
          {
            type: "setup",
            expected: { kind: null },
            setup: alert,
          },
        );
      }
      if (
        !canManageTransactionAlerts("expense", draft.paymentMethod) &&
        alert.kind !== null
      )
        throw new Error("Alerts are available only for Credit Card expenses.");
      const id = `expense-preview-${nextId.current++}`;
      const base: ExpenseEntry = {
        id,
        name: "",
        amount: 0,
        date: "",
        category: { id: "", name: "" },
        event: "",
        paymentMethod: "",
        transactionId: "",
        notes: "",
      };
      const entry = applyExpenseDraft(base, draft, EXPENSE_CATEGORY_OPTIONS);
      // Snapshot reminder rows: later form edits must not mutate a submitted record.
      entry.alert = {
        kind: alert.kind,
        ...(alert.custom
          ? {
              custom: {
                ...alert.custom,
                rows: alert.custom.rows.map((row) => ({ ...row })),
              },
            }
          : {}),
      };
      setEntries((current) => [entry, ...current]);
      return id;
    },
    [EXPENSE_CATEGORY_OPTIONS],
  );
  const updateExpense = useCallback(
    (id: string, draft: ExpenseDraft, reminderChange?: ReminderChange) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original) throw new Error("This Expense is no longer available.");
      // Validate alert conflicts before changing either part of the transaction.
      const updated = applyExpenseEdit(
        original,
        draft,
        EXPENSE_CATEGORY_OPTIONS,
        reminderChange,
      );
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? updated : entry)),
      );
    },
    [entries, EXPENSE_CATEGORY_OPTIONS],
  );
  const deleteExpense = useCallback(
    (id: string) =>
      setEntries((current) => current.filter((entry) => entry.id !== id)),
    [],
  );
  const value = useMemo(
    () => ({
      entries,
      addExpense,
      updateExpense,
      deleteExpense,
      changeReminder,
    }),
    [entries, addExpense, updateExpense, deleteExpense, changeReminder],
  );
  return (
    <ExpensePreviewContext.Provider value={value}>
      {children}
    </ExpensePreviewContext.Provider>
  );
}
