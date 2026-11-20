// Server Loans and capital-Loan alarms. Status writes are locked and reconciled; backend owns linked Expenses.
import { createContext, useMemo, useRef, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";

import {
  getLoanCollection,
  getLoan,
  loanRecord,
  saveLoan,
  removeLoan,
  commitLoanSchedule,
  type LoanRecord,
} from "@/api/apis/loanService";
import {
  getCategoryAlarms,
  alarmSetup,
  alarmInput,
  sendReminder,
  updateAlarm,
  removeAlarm,
  type ReminderAttempt,
} from "@/api/apis/alarmService";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";
import { assertValidLoanSubmission, loanEntryToDraft } from "@/utils/loan";
import type { LoanSchedulePreviewRow } from "@/utils/loanSchedulePreview";
import type { LoanEntry, LoanSubmission } from "@/types/Loan";

export interface LoanSaveResult {
  id: string;
  reminders: ReminderAttempt[];
}
interface LoanPreviewValue {
  entries: LoanEntry[];
  loading: boolean;
  error: unknown;
  pending: boolean;
  refetch: () => void;
  addLoan: (input: LoanSubmission) => Promise<LoanSaveResult>;
  updateLoan: (
    id: string,
    input: LoanSubmission,
    preserveReminders?: boolean,
    baseline?: LoanEntry,
  ) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  changeReminder: (id: string, change: ReminderChange) => Promise<void>;
  updateSchedule: (
    id: string,
    baseline: LoanSchedulePreviewRow[],
    draft: LoanSchedulePreviewRow[],
  ) => Promise<LoanEntry>;
}
export const LoanPreviewContext = createContext<LoanPreviewValue | undefined>(
  undefined,
);
export function LoanPreviewProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;

  const client = useQueryClient();
  const key = useMemo(() => ["loans", account, "collection"], [account]);
  const query = useQuery({
    queryKey: key,
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getLoanCollection(account!, signal),
  });
  const alarms = useQuery({
    queryKey: ["loanAlarms", account],
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getCategoryAlarms("Loan", signal),
  });
  const entries = useMemo(
    () =>
      !account || isLoading
        ? []
        : (query.data || []).map((row) => ({
            ...loanRecord(row),
            alert: alarmSetup(
              (alarms.data || []).filter(
                (alarm) => alarm.notificationOf === row.loanId,
              ),
            ),
          })),
    [account, isLoading, query.data, alarms.data],
  );
  const current = useRef(entries);
  current.current = entries;
  const locked = useRef(false);
  const mutation = useMutation({
    mutationFn: (request: () => Promise<LoanRecord>) => request(),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const active = () => !!account && owner.current === account;
  const ensureActive = () => {
    if (!active())
      throw Error("Your account has changed. Please sign in again.");
  };
  const invalidate = (alarmsOnly = false) => {
    if (!active()) return;
    for (const prefix of alarmsOnly
      ? ["loanAlarms", "latestAlarm"]
      : [
          "loans",
          "loanAlarms",
          "expenses",
          "homeStats",
          "budgets",
          "reports",
          "latestAlarm",
        ]) {
      void client.invalidateQueries({ queryKey: [prefix, account] });
    }
  };
  const write = async (request: () => Promise<LoanRecord>, deleted = false) => {
    ensureActive();
    try {
      const record = await mutation.mutateAsync(request);
      loanRecord(record);
      ensureActive();
      client.setQueryData<LoanRecord[]>(key, (previous) =>
        previous
          ? deleted
            ? previous.filter((row) => row.loanId !== record.loanId)
            : [
                record,
                ...previous.filter((row) => row.loanId !== record.loanId),
              ]
          : previous,
      );
      if (deleted)
        client.removeQueries({
          queryKey: ["loans", account, "detail", record.loanId],
          exact: true,
        });
      else
        client.setQueryData(
          ["loans", account, "detail", record.loanId],
          record,
        );
      return record;
    } finally {
      invalidate();
    }
  };
  const withLock = async <T,>(action: () => Promise<T>): Promise<T> => {
    ensureActive();
    if (locked.current)
      throw Error("Please wait for the current Loan request.");
    locked.current = true;
    try {
      return await action();
    } finally {
      locked.current = false;
    }
  };
  // Manager updates alarm IDs directly, never recreates a Loan. Fetch history before applying optimistic-concurrency checks.
  const changeReminder = (id: string, change: ReminderChange) =>
    withLock(async () => {
      const entry =
        current.current.find((row) => row.id === id) ||
        loanRecord(await getLoan(id));
      ensureActive();
      const records = (await getCategoryAlarms("Loan")).filter(
        (row) => row.notificationOf === id,
      );
      ensureActive();
      const before = alarmSetup(records);
      const after = applyReminderChange(before, change);
      const previous = before.custom?.rows || [];
      const next = after.custom?.rows || [];
      try {
        for (const row of next) {
          ensureActive();
          const input = {
            ...alarmInput(
              row,
              id,
              entry.loanName,
              user!.userTimeZone,
              after.custom?.cardLastDigits,
            ),
            category: "Loan",
          };
          const old = previous.find((item) => item.id === row.id);
          if (old) {
            const oldInput = {
              ...alarmInput(
                old,
                id,
                entry.loanName,
                user!.userTimeZone,
                before.custom?.cardLastDigits,
              ),
              category: "Loan",
            };
            if (JSON.stringify(oldInput) !== JSON.stringify(input))
              await updateAlarm(row.id, input);
          } else {
            const attempt: ReminderAttempt = { input, status: "missing" };
            await sendReminder(attempt);
            if (attempt.status !== "confirmed")
              throw Error(
                attempt.error ||
                  "Reminder outcome is uncertain. Check Manage Reminder.",
              );
          }
        }
        for (const old of previous) {
          ensureActive();
          if (!next.some((row) => row.id === old.id)) await removeAlarm(old.id);
        }
      } finally {
        invalidate(true);
      }
    });
  const value: LoanPreviewValue = {
    entries,
    loading: !!account && (query.isPending || alarms.isPending),
    error: query.error || alarms.error,
    pending: mutation.isPending,
    refetch: () => {
      void query.refetch();
      void alarms.refetch();
    },
    changeReminder,
    addLoan: (input) =>
      withLock(async () => {
        assertValidLoanSubmission(input);
        if (input.alert.kind !== null)
          applyReminderChange(
            { kind: null },
            { type: "setup", expected: { kind: null }, setup: input.alert },
          );
        const record = await write(() => saveLoan(input));
        const reminders: ReminderAttempt[] = (
          input.alert.custom?.rows || []
        ).map((row) => ({
          input: {
            ...alarmInput(
              row,
              record.loanId,
              input.draft.loanName,
              user!.userTimeZone,
              input.alert.custom?.cardLastDigits,
            ),
            category: "Loan",
          },
          status: "missing",
        }));
        for (const attempt of reminders) {
          if (!active()) break;
          await sendReminder(attempt);
        }
        invalidate(true);
        return { id: record.loanId, reminders };
      }),
    updateLoan: async (id, input, preserveReminders = true, baseline) => {
      await withLock(async () => {
        const original =
          baseline ||
          current.current.find((row) => row.id === id) ||
          loanRecord(await getLoan(id));
        assertValidLoanSubmission(
          { ...input, alert: original.alert },
          new Date(),
          original,
        );
        await write(() => saveLoan(input, id, loanEntryToDraft(original)));
      });
      if (!preserveReminders) {
        const before = current.current.find((row) => row.id === id)?.alert;
        if (before)
          await changeReminder(id, {
            type: "setup",
            expected: before,
            setup: input.alert,
          });
      }
    },
    updateSchedule: (id, baseline, draft) =>
      withLock(async () => {
        const publish = (record: LoanRecord) => {
          ensureActive();
          client.setQueryData(["loans", account, "detail", id], record);
          client.setQueryData<LoanRecord[]>(key, (old) =>
            old?.map((row) => (row.loanId === id ? record : row)),
          );
        };
        const record = await write(() =>
          commitLoanSchedule(id, baseline, draft, publish, active),
        );
        return loanRecord(record);
      }),
    deleteLoan: (id) =>
      withLock(async () => {
        await write(() => removeLoan(id), true);
      }),
  };
  return (
    <LoanPreviewContext.Provider value={value}>
      {children}
    </LoanPreviewContext.Provider>
  );
}
