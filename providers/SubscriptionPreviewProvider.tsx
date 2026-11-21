// Server tracked Subscriptions and saved alarms; renewals are tracking dates, not charges or notifications.
import { createContext, useMemo, useRef, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";
import {
  getSubscriptionCollection,
  getSubscription,
  subscriptionRecord,
  saveSubscription,
  removeSubscription,
  type SubscriptionRecord,
} from "@/api/apis/subscriptionService";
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
import { assertValidSubscription } from "@/utils/subscription";
import type {
  SubscriptionEntry,
  SubscriptionSubmission,
} from "@/types/Subscription";

export interface SubscriptionSaveResult {
  id: string;
  reminders: ReminderAttempt[];
}
interface SubscriptionPreviewValue {
  entries: SubscriptionEntry[];
  loading: boolean;
  error: unknown;
  dataLoading: boolean;
  dataError: unknown;
  hasData: boolean;
  remindersLoading: boolean;
  remindersError: unknown;
  hasReminderData: boolean;
  refetchData: () => void;
  refetchReminders: () => void;
  pending: boolean;
  refetch: () => void;
  addSubscription: (
    input: SubscriptionSubmission,
  ) => Promise<SubscriptionSaveResult>;
  updateSubscription: (
    id: string,
    input: SubscriptionSubmission,
    preserveReminders?: boolean,
  ) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  changeReminder: (id: string, change: ReminderChange) => Promise<void>;
}
export const SubscriptionPreviewContext = createContext<
  SubscriptionPreviewValue | undefined
>(undefined);
export function SubscriptionPreviewProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const categories = useCatalogOptions(
    "Subscription",
    SUBSCRIPTION_CATEGORY_OPTIONS,
  );
  const client = useQueryClient();
  const key = useMemo(
    () => ["subscriptions", account, "collection"],
    [account],
  );
  const query = useQuery({
    queryKey: key,
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getSubscriptionCollection(account!, signal),
  });
  const alarms = useQuery({
    queryKey: ["subscriptionAlarms", account],
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getCategoryAlarms("subscription", signal),
  });
  const entries = useMemo(
    () =>
      !account || isLoading
        ? []
        : (query.data || []).map((row) => ({
            ...subscriptionRecord(row, categories),
            alert: alarmSetup(
              (alarms.data || []).filter(
                (alarm) => alarm.notificationOf === row.subscriptionId,
              ),
            ),
          })),
    [account, isLoading, query.data, categories, alarms.data],
  );
  const current = useRef(entries);
  current.current = entries;
  const locked = useRef(false);
  const mutation = useMutation({
    mutationFn: (request: () => Promise<SubscriptionRecord>) => request(),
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
      ? ["subscriptionAlarms", "latestAlarm"]
      : [
          "subscriptions",
          "subscriptionAlarms",
          "homeStats",
          "catalog",
          "reports",
          "latestAlarm",
        ]) {
      void client.invalidateQueries({ queryKey: [prefix, account] });
    }
  };
  const write = async (
    request: () => Promise<SubscriptionRecord>,
    deleted = false,
  ) => {
    ensureActive();
    try {
      const record = await mutation.mutateAsync(request);
      subscriptionRecord(record, categories);
      ensureActive();
      client.setQueryData<SubscriptionRecord[]>(key, (previous) =>
        previous
          ? deleted
            ? previous.filter(
                (row) => row.subscriptionId !== record.subscriptionId,
              )
            : [
                record,
                ...previous.filter(
                  (row) => row.subscriptionId !== record.subscriptionId,
                ),
              ]
          : previous,
      );
      if (deleted)
        client.removeQueries({
          queryKey: ["subscriptions", account, "detail", record.subscriptionId],
          exact: true,
        });
      else
        client.setQueryData(
          ["subscriptions", account, "detail", record.subscriptionId],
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
      throw Error("Please wait for the current Subscription request.");
    locked.current = true;
    try {
      return await action();
    } finally {
      locked.current = false;
    }
  };
  // Manager updates alarm IDs directly, never recreates a Subscription. Fetch history before applying optimistic-concurrency checks.
  const changeReminder = (id: string, change: ReminderChange) =>
    withLock(async () => {
      const entry =
        current.current.find((row) => row.id === id) ||
        subscriptionRecord(await getSubscription(id), categories);
      ensureActive();
      const records = (await getCategoryAlarms("subscription")).filter(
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
              entry.serviceName,
              user!.userTimeZone,
              after.custom?.cardLastDigits,
            ),
            category: "subscription",
          };
          const old = previous.find((item) => item.id === row.id);
          if (old) {
            const oldInput = {
              ...alarmInput(
                old,
                id,
                entry.serviceName,
                user!.userTimeZone,
                before.custom?.cardLastDigits,
              ),
              category: "subscription",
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
  const value: SubscriptionPreviewValue = {
    entries,
    loading: !!account && (query.isPending || alarms.isPending),
    error: query.error || alarms.error,
    dataLoading: !!account && query.isPending,
    dataError: query.error,
    hasData: query.data !== undefined,
    remindersLoading: !!account && alarms.isPending,
    remindersError: alarms.error,
    hasReminderData: alarms.data !== undefined,
    refetchData: () => {
      void query.refetch();
    },
    refetchReminders: () => {
      void alarms.refetch();
    },
    pending: mutation.isPending,
    refetch: () => {
      void query.refetch();
      void alarms.refetch();
    },
    changeReminder,
    addSubscription: (input) =>
      withLock(async () => {
        assertValidSubscription(input);
        if (input.alert.kind !== null)
          applyReminderChange(
            { kind: null },
            { type: "setup", expected: { kind: null }, setup: input.alert },
          );
        const record = await write(() => saveSubscription(input));
        const reminders: ReminderAttempt[] = (
          input.alert.custom?.rows || []
        ).map((row) => ({
          input: {
            ...alarmInput(
              row,
              record.subscriptionId,
              input.draft.serviceName,
              user!.userTimeZone,
              input.alert.custom?.cardLastDigits,
            ),
            category: "subscription",
          },
          status: "missing",
        }));
        for (const attempt of reminders) {
          if (!active()) break;
          await sendReminder(attempt);
        }
        invalidate(true);
        return { id: record.subscriptionId, reminders };
      }),
    updateSubscription: async (id, input, preserveReminders = true) => {
      await withLock(async () => {
        const original =
          current.current.find((row) => row.id === id) ||
          subscriptionRecord(await getSubscription(id), categories);
        assertValidSubscription({ ...input, alert: original.alert }, original);
        await write(() => saveSubscription(input, id));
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
    deleteSubscription: (id) =>
      withLock(async () => {
        await write(() => removeSubscription(id), true);
      }),
  };
  return (
    <SubscriptionPreviewContext.Provider value={value}>
      {children}
    </SubscriptionPreviewContext.Provider>
  );
}
