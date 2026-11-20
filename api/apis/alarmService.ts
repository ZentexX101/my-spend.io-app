// Linked Expense alarm writes are explicit; uncertain POST results are never blindly replayed.
import { getErrorMessage } from "@/utils/errrorHandler";
import api from "@/utils/api";
import { unpack } from "./catalogService";
import type { ReminderSetup } from "@/utils/reminder";
import type { AlertRowDraft } from "@/types/Alert";
export interface AlarmRecord {
  alarmId: string;
  notificationOf: string;
  category: string;
  alarmTime: string;
  userTimeZone: string;
  alertType: string[];
  description?: string;
  lastThreeDigitsOfCard?: string;
  delivered?: boolean;
}
export interface AlarmInput {
  title: string;
  description: string;
  category: string;
  userTimeZone: string;
  time: string;
  alertType: string[];
  notificationOf: string;
  lastThreeDigitsOfCard?: string;
}
export interface ReminderAttempt {
  input: AlarmInput;
  status: "missing" | "confirmed" | "unknown";
  alarmId?: string;
  error?: string;
}
export async function getExpenseAlarms(signal?: AbortSignal) {
  return getCategoryAlarms("expense", signal);
}
// Category history includes delivered rows, so unknown create outcomes can be reconciled without guessing.
export async function getCategoryAlarms(
  category: string,
  signal?: AbortSignal,
) {
  const data = unpack<AlarmRecord[]>(
    (
      await api.get(
        `/alarm/get-alarm-by-category/${encodeURIComponent(category)}`,
        { signal },
      )
    ).data,
  );
  if (!Array.isArray(data)) throw Error("Invalid reminder list.");
  return data;
}
export function alarmLocalTime(alarm: AlarmRecord) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: alarm.userTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(alarm.alarmTime));
  const part = (name: string) => parts.find((row) => row.type === name)?.value;
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}
export function alarmSetup(alarms: AlarmRecord[]): ReminderSetup {
  const pending = alarms.filter((row) => !row.delivered);
  return pending.length
    ? {
        kind: "custom",
        custom: {
          cardLastDigits: pending[0].lastThreeDigitsOfCard || "",
          rows: pending.map((row) => ({
            id: row.alarmId,
            ...alarmLocalTime(row),
            message: row.description || "",
            call: row.alertType.includes("call"),
            sms: row.alertType.includes("SMS"),
            email: row.alertType.includes("email"),
          })),
        },
      }
    : { kind: null };
}
export function alarmInput(
  row: AlertRowDraft,
  id: string,
  title: string,
  timezone: string,
  card = "",
): AlarmInput {
  return {
    title,
    description: row.message,
    category: "expense",
    userTimeZone: timezone,
    time: `${row.date}T${row.time}:00`,
    alertType: [
      ...(row.email ? ["email"] : []),
      ...(row.call ? ["call"] : []),
      ...(row.sms ? ["SMS"] : []),
    ],
    notificationOf: id,
    lastThreeDigitsOfCard: card,
  };
}
export function alarmMatches(record: AlarmRecord, input: AlarmInput) {
  const local = alarmLocalTime(record);
  return (
    record.notificationOf === input.notificationOf &&
    record.category === input.category &&
    record.userTimeZone === input.userTimeZone &&
    (record.lastThreeDigitsOfCard || "") ===
      (input.lastThreeDigitsOfCard || "") &&
    `${local.date}T${local.time}:00` === input.time &&
    (record.description || "") === input.description &&
    [...record.alertType].sort().join() === [...input.alertType].sort().join()
  );
}
export function isFutureReminder(input: AlarmInput, now = new Date()) {
  const local = alarmLocalTime({
    alarmTime: now.toISOString(),
    userTimeZone: input.userTimeZone,
  } as AlarmRecord);
  return input.time > `${local.date}T${local.time}:00`;
}
export async function sendReminder(attempt: ReminderAttempt) {
  if (!isFutureReminder(attempt.input)) {
    attempt.status = "missing";
    attempt.error =
      "This reminder time has passed. Choose a new future time in Manage Reminder.";
    return;
  }
  try {
    const alarm = unpack<AlarmRecord>(
      (await api.post("/alarm/create-alarm", attempt.input)).data,
    );
    if (!alarm?.alarmId)
      throw Error("Reminder outcome could not be confirmed.");
    attempt.status = "confirmed";
    attempt.alarmId = alarm.alarmId;
    attempt.error = undefined;
  } catch (error) {
    const status = (error as { response?: { status: number } }).response
      ?.status;
    attempt.status =
      status && status >= 400 && status < 500 ? "missing" : "unknown";
    attempt.error = getErrorMessage(error, "Unable to create reminder.");
  }
}
export async function retryReminders(
  attempts: ReminderAttempt[],
  active = () => true,
  category = "expense",
) {
  if (!active()) throw Error("Your account has changed.");
  const records = await getCategoryAlarms(category);
  const used = new Set(
    attempts.filter((row) => row.alarmId).map((row) => row.alarmId),
  );
  for (const attempt of attempts) {
    if (!active()) throw Error("Your account has changed.");
    if (attempt.status === "confirmed") continue;
    const match = records.find(
      (row) => !used.has(row.alarmId) && alarmMatches(row, attempt.input),
    );
    if (match) {
      attempt.status = "confirmed";
      attempt.alarmId = match.alarmId;
      used.add(match.alarmId);
      continue;
    }
    if (attempt.status === "unknown") {
      attempt.error =
        "Reminder outcome is uncertain. Check Manage Reminder before adding another.";
      continue;
    }
    // Reject expired rows locally; backend remains the authority on DST/time validation.
    await sendReminder(attempt);
  }
  return attempts;
}
export async function updateAlarm(id: string, payload: AlarmInput) {
  return unpack<AlarmRecord>(
    (await api.put(`/alarm/update-alarm/${encodeURIComponent(id)}`, payload))
      .data,
  );
}
export async function removeAlarm(id: string) {
  return unpack<AlarmRecord>(
    (await api.delete(`/alarm/delete-alarm/${encodeURIComponent(id)}`)).data,
  );
}
