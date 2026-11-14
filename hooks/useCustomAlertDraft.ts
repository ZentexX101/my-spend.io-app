// Owns shared card metadata and independently configured local reminders.
import type {
  AlertRowDraft,
  CustomAlertDraft,
  CustomAlertErrors,
} from "@/types/Alert";
import { DEFAULT_CARD_ALERT_MESSAGE } from "@/utils/constants/alert";
import {
  createAlertRow,
  createCustomAlertDraft,
  hasCustomAlertErrors,
  validateCustomAlertDraft,
} from "@/utils/alert";
import { useRef, useState } from "react";

type AlertTextField = Exclude<
  keyof AlertRowDraft,
  "id" | "call" | "sms" | "email"
>;

export function useCustomAlertDraft(
  defaultMessage = DEFAULT_CARD_ALERT_MESSAGE,
  initialDraft?: CustomAlertDraft,
  allowEmpty = false,
  defaultChannel: "call" | "email" = "call",
) {
  const [draft, setDraft] = useState(() => {
    if (initialDraft)
      return {
        ...initialDraft,
        rows: initialDraft.rows.map((row) => ({ ...row })),
      };
    const initial = createCustomAlertDraft();

    return {
      ...initial,
      rows: initial.rows.map((row) => ({
        ...row,
        message: defaultMessage,
        ...(defaultChannel === "email"
          ? { email: true, call: false, sms: false }
          : {}),
      })),
    };
  });

  const [errors, setErrors] = useState<CustomAlertErrors>({ byId: {} });
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [customMessageIds, setCustomMessageIds] = useState<string[]>(
    () => initialDraft?.rows.map((row) => row.id) ?? [],
  );
  const nextId = useRef(1);
  const reservedIds = useRef(new Set(initialDraft?.rows.map((row) => row.id)));

  const clearRowError = (id: string, field: AlertTextField | "channels") => {
    setErrors((current) => {
      const fields = { ...current.byId[id], [field]: undefined };
      const byId = { ...current.byId, [id]: fields };

      if (!Object.values(fields).some(Boolean)) delete byId[id];
      return { ...current, byId };
    });
  };

  const updateCard = (value: string) => {
    setDraft((current) => ({
      ...current,
      cardLastDigits: value.replace(/\D/g, "").slice(0, 4),
    }));
    setErrors((current) => ({ ...current, cardLastDigits: undefined }));
  };

  const updateChannels = (
    id: string,
    channel: "call" | "sms" | "email",
    value: boolean,
  ) => {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === id
          ? {
              ...row,
              [channel]: value,
              ...(value && channel === "email"
                ? { call: false, sms: false }
                : {}),
              ...(value && channel !== "email" && row.email
                ? { email: false }
                : {}),
            }
          : row,
      ),
    }));
    clearRowError(id, "channels");
  };

  const updateRow = (id: string, field: AlertTextField, value: string) => {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      ),
    }));
    clearRowError(id, field);
  };

  const addAlert = () => {
    do {
      nextId.current += 1;
    } while (reservedIds.current.has(`alert-${nextId.current}`));
    reservedIds.current.add(`alert-${nextId.current}`);

    const row = {
      ...createAlertRow(`alert-${nextId.current}`),
      message: defaultMessage,
      ...(defaultChannel === "email"
        ? { email: true, call: false, sms: false }
        : {}),
    };

    setDraft((current) => ({
      ...current,
      rows: [...current.rows, row],
    }));
    setErrors((current) => ({ ...current, rows: undefined }));
  };

  const removeAlert = (id: string) => {
    // Retain one editable reminder; Skip bypasses optional alert setup.
    if (!allowEmpty && draft.rows.length <= 1) return;

    setDraft((current) =>
      allowEmpty || current.rows.length > 1
        ? {
            ...current,
            rows: current.rows.filter((row) => row.id !== id),
          }
        : current,
    );

    setCustomMessageIds((current) => current.filter((item) => item !== id));

    setErrors((current) => {
      const byId = { ...current.byId };
      delete byId[id];
      return { ...current, byId };
    });
  };

  const startCustomMessage = (id: string) => {
    setCustomMessageIds((current) =>
      current.includes(id) ? current : [...current, id],
    );
    if (!customMessageIds.includes(id)) updateRow(id, "message", "");
  };

  const showMessageTemplates = (id: string) => {
    setCustomMessageIds((current) => current.filter((item) => item !== id));
  };

  const selectMessageTemplate = (id: string, message: string) => {
    showMessageTemplates(id);
    updateRow(id, "message", message);
  };

  const validate = (unchangedDraft?: CustomAlertDraft) => {
    const next = validateCustomAlertDraft(draft);
    // Historical saved reminders may stay unchanged during reminder-only editing.
    if (unchangedDraft) {
      for (const row of draft.rows) {
        if (
          unchangedDraft.rows.some(
            (original) => JSON.stringify(original) === JSON.stringify(row),
          )
        )
          delete next.byId[row.id];
      }
    }
    setErrors(next);

    if (hasCustomAlertErrors(next)) {
      setValidationAttempt((current) => current + 1);
      return false;
    }

    return true;
  };

  return {
    draft,
    errors,
    validationAttempt,
    customMessageIds,
    startCustomMessage,
    selectMessageTemplate,
    updateCard,
    updateChannels,
    updateRow,
    addAlert,
    removeAlert,
    validate,
  };
}
