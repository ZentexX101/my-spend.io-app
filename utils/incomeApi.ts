// Server names/IDs are mapped once; date-only input keeps the chosen calendar day.
import type { IncomeDraft, IncomeSourceOption } from "@/types/Transaction";
import type { IncomeEntry } from "@/types/Income";
import { parseDateOnly } from "@/utils/date";
export interface IncomeRecord {
  incomeId: string; amount: number; incomeDate: string; category: string;
  transactionMethod?: string; description?: string; color?: string;
}
export function incomePayload(draft: IncomeDraft, sources: IncomeSourceOption[]) {
  if (!parseDateOnly(draft.date)) throw Error("Choose a valid date.");
  return { amount: Number(draft.amount), incomeDate: draft.date + "T00:00:00.000Z", category: draft.source.trim(),
    transactionMethod: draft.paymentMethod, description: draft.notes.trim(), color: sources.find(row => row.name === draft.source)?.color };
}
export function incomeRecord(record: IncomeRecord, sources: IncomeSourceOption[]): IncomeEntry {
  if (!record?.incomeId || !Number.isFinite(record.amount) || !record.category || !parseDateOnly(record.incomeDate?.slice(0,10))) throw Error("Invalid Income response.");
  return { id: record.incomeId, amount: record.amount, date: record.incomeDate.slice(0,10),
    source: sources.find(row => row.name.toLowerCase() === record.category.toLowerCase()) || { id: record.category, name: record.category, color: record.color },
    paymentMethod: record.transactionMethod || "", notes: record.description || "" };
}
