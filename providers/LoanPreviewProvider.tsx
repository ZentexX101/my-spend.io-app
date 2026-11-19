// Owns session Loans and demo schedule updates, including linked local Expenses.
import { useExpensePreview } from "@/hooks/useExpensePreview";
import type { LoanEntry, LoanSubmission } from "@/types/Loan";
import type { ExpenseDraft } from "@/types/Transaction";
import { toDateOnly } from "@/utils/date";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";
import {
  createLoanSchedulePreview,
  mergeLoanSchedulePreview,
  type LoanSchedulePreviewRow,
} from "@/utils/loanSchedulePreview";
import {
  applyLoanDraft,
  assertValidLoanSubmission,
  createLoanSnapshot,
} from "@/utils/loan";
import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ScheduleUpdateResult {
  rows: LoanSchedulePreviewRow[];
  expensesAdded: number;
}

interface LoanPreviewValue {
  entries: LoanEntry[];
  addLoan: (input: LoanSubmission) => string;
  updateLoan: (
    id: string,
    input: LoanSubmission,
    preserveReminders?: boolean,
  ) => void;
  deleteLoan: (id: string) => void;
  changeReminder: (id: string, change: ReminderChange) => void;
  schedulePreviews: Record<string, LoanSchedulePreviewRow[]>;
  updateSchedulePreview: (
    id: string,
    rows: LoanSchedulePreviewRow[],
  ) => ScheduleUpdateResult;
}

export const LoanPreviewContext = createContext<LoanPreviewValue | undefined>(
  undefined,
);

// Demo mapping only. The API must eventually supply the actual Expense contract.
function createScheduleExpenseDraft(
  loan: LoanEntry,
  row: LoanSchedulePreviewRow,
  recordedDate: string,
): ExpenseDraft {
  const draft: ExpenseDraft = {
    name: `${loan.loanName} - Demo installment`,
    amount: String(row.amount),
    date: recordedDate,
    category: "Loan Payments",
    event: "Regular",
    paymentMethod: "Bank",
    transactionId: `demo-loan:${loan.id}:${row.installmentId}`,
    notes: `Demo schedule expense. Scheduled due date: ${row.dueDate}. This entry does not mark the installment as paid.`,
  };

  if (Object.keys(validateExpenseDraft(draft)).length) {
    throw new Error("Unable to create an Expense from this demo installment.");
  }

  return draft;
}

export function LoanPreviewProvider({ children }: { children: ReactNode }) {
  const { addPreviewExpense: addExpense } = useExpensePreview();
  const [entries, setEntries] = useState<LoanEntry[]>([]);
  const [schedulePreviews, setSchedulePreviews] = useState<
    Record<string, LoanSchedulePreviewRow[]>
  >({});
  const nextId = useRef(1);

  // Synchronous snapshots protect against repeated calls before React re-renders.
  const loansRef = useRef(entries);
  const schedulesRef = useRef(schedulePreviews);
  const expenseLinksRef = useRef<Record<string, Record<string, string>>>({});

  const publishLoans = useCallback((next: LoanEntry[]) => {
    loansRef.current = next;
    setEntries(next);
  }, []);

  const changeReminder = useCallback(
    (id: string, change: ReminderChange) => {
      const current = loansRef.current;
      const original = current.find((entry) => entry.id === id);
      if (!original) throw new Error("This Loan is no longer available.");

      const alert = applyReminderChange(original.alert, change);
      publishLoans(
        current.map((entry) => (entry.id === id ? { ...entry, alert } : entry)),
      );
    },
    [publishLoans],
  );

  const updateSchedulePreview = useCallback(
    (id: string, rows: LoanSchedulePreviewRow[]): ScheduleUpdateResult => {
      const loan = loansRef.current.find((entry) => entry.id === id);
      if (!loan) throw new Error("This Loan is no longer available.");

      const original = schedulesRef.current[id] ?? createLoanSchedulePreview();

      // Merge only known fixture IDs. Submitted dates/amounts cannot replace them.
      const committed = mergeLoanSchedulePreview(original, rows);
      const recordedDate = toDateOnly(new Date());
      const links = expenseLinksRef.current[id] ?? {};

      // Prepare every draft before creating any Expenses.
      const pending = committed
        .filter(
          (row) =>
            row.isAvailableAtExpense &&
            !original.find((saved) => saved.installmentId === row.installmentId)
              ?.isAvailableAtExpense &&
            !links[row.installmentId],
        )
        .map((row) => ({
          installmentId: row.installmentId,
          draft: createScheduleExpenseDraft(loan, row, recordedDate),
        }));

      expenseLinksRef.current[id] = links;
      let expensesAdded = 0;

      for (const item of pending) {
        const expenseId = addExpense(item.draft, { kind: null });

        // Record each successful insert immediately, so retry cannot duplicate it.
        links[item.installmentId] = expenseId;
        expensesAdded += 1;
      }

      const next = { ...schedulesRef.current, [id]: committed };
      schedulesRef.current = next;
      setSchedulePreviews(next);

      // These demo flags never alter principal, paidAmount or interest calculations.
      return {
        rows: committed.map((row) => ({ ...row })),
        expensesAdded,
      };
    },
    [addExpense],
  );

  const addLoan = useCallback(
    (input: LoanSubmission) => {
      assertValidLoanSubmission(input);
      const id = `loan-preview-${nextId.current++}`;
      const entry = createLoanSnapshot(id, input);
      publishLoans([entry, ...loansRef.current]);
      return id;
    },
    [publishLoans],
  );

  const updateLoan = useCallback(
    (id: string, input: LoanSubmission, preserveReminders = false) => {
      const current = loansRef.current;
      const original = current.find((entry) => entry.id === id);
      if (!original) throw new Error("This Loan is no longer available.");

      if (preserveReminders) input = { ...input, alert: original.alert };
      const updated = applyLoanDraft(original, input);
      publishLoans(current.map((entry) => (entry.id === id ? updated : entry)));
    },
    [publishLoans],
  );

  const deleteLoan = useCallback(
    (id: string) => {
      publishLoans(loansRef.current.filter((entry) => entry.id !== id));

      const nextSchedules = { ...schedulesRef.current };
      delete nextSchedules[id];
      schedulesRef.current = nextSchedules;
      setSchedulePreviews(nextSchedules);
      delete expenseLinksRef.current[id];

      // Separately recorded Expenses remain; deleting a Loan never deletes them.
    },
    [publishLoans],
  );

  const value = useMemo(
    () => ({
      entries,
      addLoan,
      updateLoan,
      deleteLoan,
      changeReminder,
      schedulePreviews,
      updateSchedulePreview,
    }),
    [
      entries,
      addLoan,
      updateLoan,
      deleteLoan,
      changeReminder,
      schedulePreviews,
      updateSchedulePreview,
    ],
  );

  return (
    <LoanPreviewContext.Provider value={value}>
      {children}
    </LoanPreviewContext.Provider>
  );
}
