// Keeps Subscription CRUD in memory; a full reload clears these preview records.
import type {
  SubscriptionEntry,
  SubscriptionSubmission,
} from "@/types/Subscription";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";
import {
  assertValidSubscription,
  createSubscriptionSnapshot,
} from "@/utils/subscription";
import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface SubscriptionPreviewValue {
  entries: SubscriptionEntry[];
  addSubscription: (input: SubscriptionSubmission) => string;
  updateSubscription: (
    id: string,
    input: SubscriptionSubmission,
    preserveReminders?: boolean,
  ) => void;
  deleteSubscription: (id: string) => void;
  changeReminder: (id: string, change: ReminderChange) => void;
}
export const SubscriptionPreviewContext = createContext<
  SubscriptionPreviewValue | undefined
>(undefined);
export function SubscriptionPreviewProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [entries, setEntries] = useState<SubscriptionEntry[]>([]);
  const nextId = useRef(1);
  const changeReminder = useCallback(
    (id: string, change: ReminderChange) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original)
        throw new Error("This Subscription is no longer available.");
      const alert = applyReminderChange(original.alert, change);
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, alert } : entry)),
      );
    },
    [entries],
  );
  const addSubscription = useCallback((input: SubscriptionSubmission) => {
    assertValidSubscription(input);
    const id = `subscription-preview-${nextId.current++}`;
    const entry = createSubscriptionSnapshot(id, input);
    setEntries((current) => [entry, ...current]);
    return id;
  }, []);
  const updateSubscription = useCallback(
    (id: string, input: SubscriptionSubmission, preserveReminders = false) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original)
        throw new Error("This Subscription is no longer available.");
      if (preserveReminders) input = { ...input, alert: original.alert };
      assertValidSubscription(input, original);
      const updated = createSubscriptionSnapshot(id, input, original);
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? updated : entry)),
      );
    },
    [entries],
  );
  const deleteSubscription = useCallback(
    (id: string) =>
      setEntries((current) => current.filter((entry) => entry.id !== id)),
    [],
  );
  const value = useMemo(
    () => ({
      entries,
      addSubscription,
      updateSubscription,
      deleteSubscription,
      changeReminder,
    }),
    [
      entries,
      addSubscription,
      updateSubscription,
      deleteSubscription,
      changeReminder,
    ],
  );
  return (
    <SubscriptionPreviewContext.Provider value={value}>
      {children}
    </SubscriptionPreviewContext.Provider>
  );
}
