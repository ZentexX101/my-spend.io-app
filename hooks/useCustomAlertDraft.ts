// Keeps the local Custom Alert draft above the form so Back preserves its values.
import type { AlertRowDraft, CustomAlertErrors } from "@/types/Alert";
import {
  createAlertRow,
  createCustomAlertDraft,
  hasCustomAlertErrors,
  validateCustomAlertDraft,
} from "@/utils/alert";
import { useRef, useState } from "react";

export function useCustomAlertDraft() {
  const [draft, setDraft] = useState(createCustomAlertDraft);
  const [errors, setErrors] = useState<CustomAlertErrors>({ byId: {} });
  const [validationAttempt, setValidationAttempt] = useState(0);
  // Presentation state stays above the form so Back restores custom editors too.
  const [customMessageIds, setCustomMessageIds] = useState<string[]>([]);
  const nextId = useRef(1);
  const updateCard = (value: string) => {
    setDraft((current) => ({
      ...current,
      cardLastDigits: value.replace(/\D/g, "").slice(0, 4),
    }));
    setErrors((current) => ({ ...current, cardLastDigits: undefined }));
  };
  const updateChannels = (channel: "call" | "sms", value: boolean) => {
    setDraft((current) => ({ ...current, [channel]: value }));
    setErrors((current) => ({ ...current, channels: undefined }));
  };
  const updateRow = (
    id: string,
    field: Exclude<keyof AlertRowDraft, "id">,
    value: string,
  ) => {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      ),
    }));
    setErrors((current) => {
      const fields = { ...current.byId[id], [field]: undefined };
      const byId = { ...current.byId, [id]: fields };
      if (!Object.values(fields).some(Boolean)) delete byId[id];
      return { ...current, byId };
    });
  };
  const addAlert = () => {
    nextId.current += 1;
    const row = createAlertRow(`alert-${nextId.current}`);
    setDraft((current) => ({ ...current, rows: [...current.rows, row] }));
    setErrors((current) => ({ ...current, rows: undefined }));
  };
  const removeAlert = (id: string) => {
    setCustomMessageIds((current) => current.filter((item) => item !== id));
    setDraft((current) =>
      current.rows.length > 1
        ? { ...current, rows: current.rows.filter((row) => row.id !== id) }
        : current,
    );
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
    // Keep the current text until another template is actually selected.
    setCustomMessageIds((current) => current.filter((item) => item !== id));
  };
  const selectMessageTemplate = (id: string, message: string) => {
    showMessageTemplates(id);
    updateRow(id, "message", message);
  };
  const validate = () => {
    const next = validateCustomAlertDraft(draft);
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
