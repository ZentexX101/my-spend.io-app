// Server Expense records and linked alarms; other feature previews never POST here.
import {
  createContext,
  useMemo,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import {
  getExpenses,
  createExpense,
  editExpense,
  deleteExpense as removeExpense,
  expenseRecord,
  type ExpenseRecord,
} from "@/api/apis/expenseService";
import {
  getExpenseAlarms,
  alarmSetup,
  alarmInput,
  sendReminder,
  updateAlarm,
  removeAlarm,
  type ReminderAttempt,
} from "@/api/apis/alarmService";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";
import { applyExpenseDraft, applyExpenseEdit } from "@/utils/expense";
import { validateExpenseDraft } from "@/utils/validators/expenseValidator";
import { canManageTransactionAlerts } from "@/utils/alert";
import type { ExpenseDraft } from "@/types/Transaction";
import type { ExpenseEntry, ExpenseAlertSetup } from "@/types/Expense";
export interface ExpenseSaveResult {
  id: string;
  reminders: ReminderAttempt[];
}
interface ExpensePreviewValue {
  entries: ExpenseEntry[];
  loading: boolean;
  error: unknown;
  pending: boolean;
  refetch: () => void;
  addExpense: (
    draft: ExpenseDraft,
    alert: ExpenseAlertSetup,
  ) => Promise<ExpenseSaveResult>;
  addPreviewExpense: (draft: ExpenseDraft, alert: ExpenseAlertSetup) => string;
  updateExpense: (
    id: string,
    draft: ExpenseDraft,
    change?: ReminderChange,
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  changeReminder: (id: string, change: ReminderChange) => Promise<void>;
}
export const ExpensePreviewContext = createContext<
  ExpensePreviewValue | undefined
>(undefined);
export function ExpensePreviewProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const client = useQueryClient();
  const key = useMemo(() => ["expenses", account, "collection"], [account]);
  // QueryProvider persists read cache; writes opt out of persistence/replay below.
  // The full collection is still required by the existing reports/budget adapters.
  const query = useQuery({
    queryKey: key,
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getExpenses(account!, { noLimit: true }, signal),
  });
  const alarms = useQuery({
    queryKey: ["expenseAlarms", account],
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getExpenseAlarms(signal),
  });
  const [previews, setPreviews] = useState<{
    account: string | undefined;
    rows: ExpenseEntry[];
  }>({ account, rows: [] });
  useEffect(() => {
    setPreviews({ account, rows: [] });
  }, [account]);
  const local = previews.account === account ? previews.rows : [];
  const serverEntries = useMemo(
    () =>
      !account || isLoading
        ? []
        : (query.data?.expensesWithoutLimit || []).map((row) => ({
            ...expenseRecord(row, categories),
            alert: alarmSetup(
              (alarms.data || []).filter(
                (alarm) => alarm.notificationOf === row.expenseId,
              ),
            ),
          })),
    [account, isLoading, query.data, categories, alarms.data],
  );
  const entries = [...local, ...serverEntries];
  const current = useRef(entries);
  current.current = entries;
  const previewSequence = useRef(0);
  const mutation = useMutation({
    mutationFn: (request: () => Promise<ExpenseRecord>) => request(),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const lock = useRef(false);
  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ["expenses", account] });
    void client.invalidateQueries({ queryKey: ["homeStats", account] });
    void client.invalidateQueries({ queryKey: ["reports", account] });
    void client.invalidateQueries({ queryKey: ["expenseAlarms", account] });
    void client.invalidateQueries({ queryKey: ["latestAlarm", account] });
  };
  const write = async (
    request: () => Promise<ExpenseRecord>,
    remove = false,
  ) => {
    if (!user || owner.current !== account || lock.current)
      throw Error("Please wait or sign in again.");
    lock.current = true;
    try {
      const record = await mutation.mutateAsync(request);
      expenseRecord(record, categories);
      if (owner.current !== account) throw Error("Your account has changed.");
      client.setQueryData<{ expensesWithoutLimit: ExpenseRecord[] }>(
        key,
        (previous) =>
          previous
            ? {
                ...previous,
                expensesWithoutLimit: remove
                  ? previous.expensesWithoutLimit.filter(
                      (row) => row.expenseId !== record.expenseId,
                    )
                  : [
                      record,
                      ...previous.expensesWithoutLimit.filter(
                        (row) => row.expenseId !== record.expenseId,
                      ),
                    ],
              }
            : previous,
      );
      client.setQueryData(
        ["expenses", account, "detail", record.expenseId],
        remove ? null : record,
      );
      invalidate();
      return record;
    } catch (error) {
      invalidate();
      throw error;
    } finally {
      lock.current = false;
    }
  };
  const changeReminder = async (id: string, change: ReminderChange) => {
    if (!user || owner.current !== account)
      throw Error("Please sign in again.");
    const entry = current.current.find((row) => row.id === id);
    if (!entry) throw Error("Expense no longer available.");
    if (id.startsWith("expense-preview-")) {
      const alert = applyReminderChange(entry.alert, change);
      setPreviews({
        account,
        rows: local.map((row) => (row.id === id ? { ...row, alert } : row)),
      });
      return;
    }
    const records = (await getExpenseAlarms()).filter(
      (row) => row.notificationOf === id,
    );
    const before = alarmSetup(records);
    const after = applyReminderChange(before, change);
    if (
      !canManageTransactionAlerts("expense", entry.paymentMethod) &&
      after.kind !== null
    )
      throw Error("Reminders require Credit Card.");
    const previous = before.custom?.rows || [];
    const next = after.custom?.rows || [];
    try {
      for (const row of next) {
        if (owner.current !== account) throw Error("Your account has changed.");
        const input = alarmInput(
          row,
          id,
          entry.name,
          user.userTimeZone,
          after.custom?.cardLastDigits,
        );
        if (previous.some((old) => old.id === row.id)) {
          const old = previous.find((old) => old.id === row.id)!;
          if (
            JSON.stringify(
              alarmInput(
                old,
                id,
                entry.name,
                user.userTimeZone,
                before.custom?.cardLastDigits,
              ),
            ) !== JSON.stringify(input)
          )
            await updateAlarm(row.id, input);
        } else {
          const attempt: ReminderAttempt = { input, status: "missing" };
          await sendReminder(attempt);
          if (attempt.status !== "confirmed")
            throw Error(attempt.error || "Reminder could not be confirmed.");
        }
      }
      for (const row of previous) {
        if (owner.current !== account) throw Error("Your account has changed.");
        if (!next.some((item) => item.id === row.id)) await removeAlarm(row.id);
      }
    } finally {
      void client.invalidateQueries({ queryKey: ["expenseAlarms", account] });
    void client.invalidateQueries({ queryKey: ["latestAlarm", account] });
    }
  };
  const value: ExpensePreviewValue = {
    entries,
    loading: !!user && (query.isPending || alarms.isPending),
    error: query.error || alarms.error,
    pending: mutation.isPending,
    refetch: () => {
      void query.refetch();
      void alarms.refetch();
    },
    // Product/Loan remain preview-only until their API checkpoints; no live linked write.
    addPreviewExpense: (draft, alert) => {
      if (!user || owner.current !== account)
        throw Error("Please sign in again.");
      const id = "expense-preview-" + ++previewSequence.current;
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
      const entry = {
        ...applyExpenseDraft(base, draft, categories),
        alert: JSON.parse(JSON.stringify(alert)),
      };
      setPreviews((previous) => ({
        account,
        rows: [entry, ...(previous.account === account ? previous.rows : [])],
      }));
      return id;
    },
    async addExpense(draft, alert) {
      if (Object.keys(validateExpenseDraft(draft)).length)
        throw Error("Please review Expense fields.");
      if (
        alert.kind !== null &&
        !canManageTransactionAlerts("expense", draft.paymentMethod)
      )
        throw Error("Reminders require Credit Card.");
      if (alert.kind === "custom")
        applyReminderChange(
          { kind: null },
          { type: "setup", expected: { kind: null }, setup: alert },
        );
      const record = await write(() => createExpense(draft, categories));
      const reminders: ReminderAttempt[] = (alert.custom?.rows || []).map(
        (row) => ({
          input: alarmInput(
            row,
            record.expenseId,
            draft.name,
            user!.userTimeZone,
            alert.custom?.cardLastDigits,
          ),
          status: "missing",
        }),
      );
      for (const attempt of reminders) {
        if (owner.current !== account) break;
        await sendReminder(attempt);
      }
      invalidate();
      return { id: record.expenseId, reminders };
    },
    async updateExpense(id, draft, change) {
      if (Object.keys(validateExpenseDraft(draft)).length)
        throw Error("Please review Expense fields.");
      if (id.startsWith("expense-preview-")) {
        const original = local.find((row) => row.id === id);
        if (!original) throw Error("Expense no longer available.");
        const updated = applyExpenseEdit(original, draft, categories, change);
        setPreviews({
          account,
          rows: local.map((row) => (row.id === id ? updated : row)),
        });
        return;
      }
      await write(() => editExpense(id, draft, categories));
      if (change) {
        try {
          await changeReminder(id, change);
        } catch (error) {
          throw Error(
            "Expense updated, but reminders could not be updated. Open Manage Reminder. " +
              (error instanceof Error ? error.message : ""),
          );
        }
      }
    },
    async deleteExpense(id) {
      if (id.startsWith("expense-preview-")) {
        setPreviews({ account, rows: local.filter((row) => row.id !== id) });
        return;
      }
      await write(() => removeExpense(id), true);
    },
    changeReminder,
  };
  return (
    <ExpensePreviewContext.Provider value={value}>
      {children}
    </ExpensePreviewContext.Provider>
  );
}
