// Validated reminder-only mutations: never rebuild financial records to edit an alarm.
import type {
  AlertDeliveryKind,
  AlertRowDraft,
  CustomAlertDraft,
} from "@/types/Alert";
import {
  getAlertRowTimestamp,
  hasCustomAlertErrors,
  validateCustomAlertDraft,
} from "@/utils/alert";

export interface ReminderSetup {
  // "custom" retains the existing row-container name; rows may be Email or Call/SMS.
  // This local representation is not a paid-plan entitlement or an API payload.
  kind: AlertDeliveryKind | null;
  custom?: CustomAlertDraft;
}

// Add keeps separate Email/Custom drafts; saved rows use the shared manager representation.
// Skip never submits unfinished drafts. No schedule is invented by this snapshot helper.
export function buildAddReminderSetup(
  kind: AlertDeliveryKind | null,
  custom: CustomAlertDraft,
  email: CustomAlertDraft,
): ReminderSetup {
  if (kind === null) return { kind: null };
  const selected = kind === "email" ? email : custom;
  return {
    kind: "custom",
    custom: {
      ...selected,
      rows: selected.rows.map((row) => ({
        ...row,
        ...(kind === "email" ? { email: true, call: false, sms: false } : {}),
      })),
    },
  };
}

// Display only saved, active channels, consistently across transaction logs.
export function getReminderChannels(
  alert?: ReminderSetup,
): ("Call" | "SMS" | "Email")[] {
  if (alert?.kind === "email") return ["Email"];
  if (alert?.kind !== "custom" || !alert.custom) return [];
  const rows = alert.custom.rows.filter(
    (row) => getAlertRowTimestamp(row) !== null && row.message.trim(),
  );
  const channels: ("Call" | "SMS" | "Email")[] = [];
  if (rows.some((row) => row.call)) channels.push("Call");
  if (rows.some((row) => row.sms)) channels.push("SMS");
  if (rows.some((row) => row.email)) channels.push("Email");
  return channels;
}
export type ReminderChange =
  | { type: "row"; row: AlertRowDraft; expected: AlertRowDraft }
  | { type: "delete"; rowId: string | null }
  | { type: "setup"; setup: ReminderSetup; expected: ReminderSetup };

export function applyReminderChange(
  original: ReminderSetup | undefined,
  change: ReminderChange,
  now = new Date(),
): ReminderSetup {
  const current = original ?? { kind: null };
  if (change.type === "delete") {
    if (change.rowId === null) {
      if (current.kind !== "email")
        throw new Error("This reminder is no longer available.");
      return { kind: null };
    }
    if (
      current.kind !== "custom" ||
      !current.custom?.rows.some((row) => row.id === change.rowId)
    )
      throw new Error("This reminder is no longer available.");
    const rows = current.custom.rows
      .filter((row) => row.id !== change.rowId)
      .map((row) => ({ ...row }));
    return rows.length
      ? { kind: "custom", custom: { ...current.custom, rows } }
      : { kind: null };
  }
  if (change.type === "row") {
    const row =
      current.kind === "custom"
        ? current.custom?.rows.find((item) => item.id === change.row.id)
        : undefined;
    if (!row || !current.custom)
      throw new Error("This reminder is no longer available.");
    if (JSON.stringify(row) !== JSON.stringify(change.expected))
      throw new Error("This reminder changed. Close and reopen the editor.");
    if (
      JSON.stringify(row) !== JSON.stringify(change.row) &&
      hasCustomAlertErrors(
        validateCustomAlertDraft(
          { cardLastDigits: "", rows: [change.row] },
          now,
        ),
      )
    )
      throw new Error("Review the reminder date, time, message and channels.");
    return {
      kind: "custom",
      custom: {
        ...current.custom,
        rows: current.custom.rows.map((item) => ({
          ...(item.id === row.id ? change.row : item),
        })),
      },
    };
  }
  if (JSON.stringify(current) !== JSON.stringify(change.expected))
    throw new Error("These reminders changed. Close and reopen the editor.");
  if (
    change.setup.kind !== null &&
    change.setup.kind !== "email" &&
    change.setup.kind !== "custom"
  )
    throw new Error("Choose a valid reminder method.");
  if (change.setup.kind !== "custom") return { kind: change.setup.kind };
  const custom = change.setup.custom;
  if (
    !custom ||
    !custom.rows.length ||
    custom.rows.some((row) => !row.id.trim()) ||
    new Set(custom.rows.map((row) => row.id)).size !== custom.rows.length
  )
    throw new Error("Add at least one valid reminder with a unique ID.");
  // Unchanged historical rows can stay; only changed/new rows require future dates.
  const previous =
    current.kind === "custom" ? (current.custom?.rows ?? []) : [];
  const edited = custom.rows.filter(
    (row) =>
      !previous.some((item) => JSON.stringify(item) === JSON.stringify(row)),
  );
  const errors = validateCustomAlertDraft(
    { ...custom, rows: edited.length ? edited : custom.rows },
    now,
  );
  if (errors.cardLastDigits || (edited.length && hasCustomAlertErrors(errors)))
    throw new Error("Review the reminder date, time, message and channels.");
  return {
    kind: "custom",
    custom: { ...custom, rows: custom.rows.map((row) => ({ ...row })) },
  };
}
