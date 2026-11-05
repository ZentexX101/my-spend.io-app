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
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { applyExpenseDraft } from "@/utils/expense";

interface ExpensePreviewValue {
  entries: ExpenseEntry[];
  addExpense: (draft: ExpenseDraft, alert: ExpenseAlertSetup) => string;
  updateExpense: (id: string, draft: ExpenseDraft) => void;
  deleteExpense: (id: string) => void;
}
export const ExpensePreviewContext = createContext<
  ExpensePreviewValue | undefined
>(undefined);

export function ExpensePreviewProvider({ children }: { children: ReactNode }) {
  // Start empty so Figma's empty state is real; Submit creates testable local data.
  const [entries, setEntries] = useState<ExpenseEntry[]>([]);
  const nextId = useRef(1);
  const addExpense = useCallback(
    (draft: ExpenseDraft, alert: ExpenseAlertSetup) => {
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
    [],
  );
  const updateExpense = useCallback((id: string, draft: ExpenseDraft) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.id === id
          ? applyExpenseDraft(entry, draft, EXPENSE_CATEGORY_OPTIONS)
          : entry,
      ),
    );
  }, []);
  const deleteExpense = useCallback(
    (id: string) =>
      setEntries((current) => current.filter((entry) => entry.id !== id)),
    [],
  );
  const value = useMemo(
    () => ({ entries, addExpense, updateExpense, deleteExpense }),
    [entries, addExpense, updateExpense, deleteExpense],
  );
  return (
    <ExpensePreviewContext.Provider value={value}>
      {children}
    </ExpensePreviewContext.Provider>
  );
}
