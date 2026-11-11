// App-wide, in-memory Loan records; only Review Submit inserts a validated snapshot.
import type { LoanEntry, LoanSubmission } from "@/types/Loan";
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

interface LoanPreviewValue {
  entries: LoanEntry[];
  addLoan: (input: LoanSubmission) => string;
  updateLoan: (id: string, input: LoanSubmission) => void;
  deleteLoan: (id: string) => void;
  changeReminder: (id: string, change: ReminderChange) => void;
  schedulePreviews: Record<string, LoanSchedulePreviewRow[]>;
  updateSchedulePreview: (id: string, rows: LoanSchedulePreviewRow[]) => void;
}
export const LoanPreviewContext = createContext<LoanPreviewValue | undefined>(
  undefined,
);

export function LoanPreviewProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<LoanEntry[]>([]);
  const nextId = useRef(1);
  const changeReminder = useCallback(
    (id: string, change: ReminderChange) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original) throw new Error("This Loan is no longer available.");
      const alert = applyReminderChange(original.alert, change);
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, alert } : entry)),
      );
    },
    [entries],
  );
  // Separate demo state must never change principal, paid totals or Expense records.
  const [schedulePreviews, setSchedulePreviews] = useState<
    Record<string, LoanSchedulePreviewRow[]>
  >({});
  const updateSchedulePreview = useCallback(
    (id: string, rows: LoanSchedulePreviewRow[]) => {
      if (!entries.some((entry) => entry.id === id))
        throw new Error("This Loan is no longer available.");
      setSchedulePreviews((current) => ({
        ...current,
        [id]: mergeLoanSchedulePreview(
          current[id] ?? createLoanSchedulePreview(),
          rows,
        ),
      }));
    },
    [entries],
  );
  const addLoan = useCallback((input: LoanSubmission) => {
    assertValidLoanSubmission(input);
    const id = `loan-preview-${nextId.current++}`;
    const entry = createLoanSnapshot(id, input);
    setEntries((current) => [entry, ...current]);
    return id;
  }, []);
  const updateLoan = useCallback(
    (id: string, input: LoanSubmission) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original) throw new Error("This Loan is no longer available.");
      const updated = applyLoanDraft(original, input);
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? updated : entry)),
      );
    },
    [entries],
  );
  const deleteLoan = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
    setSchedulePreviews((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);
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
