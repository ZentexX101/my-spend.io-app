// Validates local reminders; this file does not send or schedule notifications.
import type {
  AlertDeliveryKind,
  AlertRowDraft,
  AlertRowErrors,
  CustomAlertDraft,
  CustomAlertErrors,
} from "@/types/Alert";
import { DEFAULT_CARD_ALERT_MESSAGE } from "@/utils/constants/alert";
import { parseDateOnly, toDateOnly } from "@/utils/date";
import type { TransactionType } from "@/types/Transaction";

// One eligibility rule for Add, Edit, log actions and reminder state adapters.
export function canManageTransactionAlerts(
  source: TransactionType,
  paymentMethod?: string,
): boolean {
  if (source === "income") return false;
  return source !== "expense" || paymentMethod === "Credit Card";
}

export function getAlertSelectionTarget(
  kind: AlertDeliveryKind | null,
  canUseCustomAlerts: boolean,
): "review" | "email-config" | "custom-config" | "upgrade" {
  if (kind === "custom") {
    return canUseCustomAlerts ? "custom-config" : "upgrade";
  }
  return kind === "email" ? "email-config" : "review";
}

export function createAlertRow(id: string, now = new Date()): AlertRowDraft {
  // Keep the date correct if one hour ahead crosses midnight.
  const future = new Date(now.getTime() + 60 * 60 * 1000);

  return {
    id,
    date: toDateOnly(future),
    time: `${String(future.getHours()).padStart(2, "0")}:${String(future.getMinutes()).padStart(2, "0")}`,
    message: DEFAULT_CARD_ALERT_MESSAGE,
    call: true,
    sms: false,
  };
}

export function createCustomAlertDraft(now = new Date()): CustomAlertDraft {
  return {
    cardLastDigits: "",
    rows: [createAlertRow("alert-1", now)],
  };
}

export function formatAlertTime(value: string): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return "";

  const [hours, minutes] = value.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}

export function validateCustomAlertDraft(
  draft: CustomAlertDraft,
  now = new Date(),
): CustomAlertErrors {
  const errors: CustomAlertErrors = { byId: {} };

  if (draft.cardLastDigits && !/^\d{3,4}$/.test(draft.cardLastDigits)) {
    errors.cardLastDigits =
      "Enter only the last 3 or 4 digits, or leave empty.";
  }

  if (!draft.rows.length) errors.rows = "Add at least one alert.";

  for (const row of draft.rows) {
    const rowErrors: AlertRowErrors = {};

    if (
      (!row.call && !row.sms && !row.email) ||
      (row.email && (row.call || row.sms))
    ) {
      rowErrors.channels = "Choose Email or Call/SMS for this alert.";
    }

    const date = parseDateOnly(row.date);

    if (!date || row.date < toDateOnly(now)) {
      rowErrors.date = "Choose today or a future date.";
    }

    if (!formatAlertTime(row.time)) {
      rowErrors.time = "Choose a valid alert time.";
    } else if (date && !rowErrors.date) {
      const [hours, minutes] = row.time.split(":").map(Number);
      date.setHours(hours, minutes, 0, 0);

      if (date.getTime() <= now.getTime()) {
        rowErrors.time = "Choose a time in the future.";
      }
    }

    if (!row.message.trim()) {
      rowErrors.message = "Choose an alert message.";
    }

    if (Object.keys(rowErrors).length) {
      errors.byId[row.id] = rowErrors;
    }
  }

  return errors;
}

export function hasCustomAlertErrors(errors: CustomAlertErrors): boolean {
  return Boolean(
    errors.cardLastDigits || errors.rows || Object.keys(errors.byId).length,
  );
}

// Convert a local reminder date/time without assuming UTC or backend formatting.
export function getAlertRowTimestamp(
  row: Pick<AlertRowDraft, "date" | "time">,
): number | null {
  const date = parseDateOnly(row.date);
  if (!date || !formatAlertTime(row.time)) return null;

  const [hours, minutes] = row.time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);

  // Reject clock times that do not exist during a daylight-saving transition.
  if (date.getHours() !== hours || date.getMinutes() !== minutes) return null;

  return date.getTime();
}
