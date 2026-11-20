// Notes keep server identities/totals; actualUnitPrice is a LINE TOTAL. Conversion is one backend-owned Expense write.
import api from "@/utils/api";
import { unpack } from "./catalogService";
import {
  normalizeItems,
  NOTE_STATUSES,
  type ShoppingNote,
  type NoteItem,
  type NoteStatus,
} from "@/utils/shoppingNotes";
export interface NoteRecord {
  noteId: string;
  userId: string;
  title: string;
  category: string;
  status: NoteStatus;
  items: {
    itemId: string;
    name: string;
    quantity: number;
    unit: string;
    detail: string;
    estimatedUnitPrice: number;
    actualUnitPrice: number | null;
    isPurchased: boolean;
  }[];
  estimatedTotal: number;
  actualTotal: number;
  totalItems: number;
  purchasedItems: number;
  progress: number;
  expenseConverted: boolean;
  convertedExpenseId: string | null;
  convertedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface SavedNote extends ShoppingNote {
  userId: string;
  estimatedTotal: number;
  actualTotal: number;
  totalItems: number;
  purchasedItems: number;
  progress: number;
  expenseConverted: boolean;
  convertedExpenseId: string | null;
  convertedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}
function numeric(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw Error("Invalid Note amount/count.");
  return value;
}
export function noteRecord(row: NoteRecord, account: string): SavedNote {
  if (
    !row?.noteId ||
    row.userId !== account ||
    typeof row.title !== "string" ||
    typeof row.category !== "string" ||
    !NOTE_STATUSES.includes(row.status) ||
    !Array.isArray(row.items) ||
    typeof row.expenseConverted !== "boolean" ||
    !Number.isFinite(Date.parse(row.updatedAt)) ||
    !Number.isFinite(Date.parse(row.createdAt))
  )
    throw Error("Invalid Note response or account.");
  const ids = new Set<string>();
  const items = row.items.map((item) => {
    if (
      !item.itemId ||
      ids.has(item.itemId) ||
      !item.name?.trim() ||
      typeof item.unit !== "string" ||
      typeof item.detail !== "string" ||
      typeof item.isPurchased !== "boolean" ||
      numeric(item.quantity) <= 0
    )
      throw Error("Invalid Note item.");
    ids.add(item.itemId);
    return {
      id: item.itemId,
      name: item.name,
      quantity: String(item.quantity),
      unit: item.unit,
      detail: item.detail,
      estimated: String(numeric(item.estimatedUnitPrice)),
      actual:
        item.actualUnitPrice === null
          ? ""
          : String(numeric(item.actualUnitPrice)),
      purchased: item.isPurchased,
    };
  });
  if (!items.length) throw Error("Invalid empty Note.");
  for (const field of [
    "estimatedTotal",
    "actualTotal",
    "totalItems",
    "purchasedItems",
    "progress",
  ] as const)
    numeric(row[field]);
  if (
    row.totalItems !== items.length ||
    row.purchasedItems > row.totalItems ||
    row.progress > 100 ||
    (row.expenseConverted && !row.convertedExpenseId)
  )
    throw Error("Invalid Note progress or Expense link.");
  return {
    id: row.noteId,
    userId: row.userId,
    title: row.title,
    category: row.category,
    status: row.status,
    items,
    updatedAt: Date.parse(row.updatedAt),
    createdAt: row.createdAt,
    estimatedTotal: row.estimatedTotal,
    actualTotal: row.actualTotal,
    totalItems: row.totalItems,
    purchasedItems: row.purchasedItems,
    progress: row.progress,
    expenseConverted: row.expenseConverted,
    convertedExpenseId: row.convertedExpenseId,
    convertedAt: row.convertedAt,
    completedAt: row.completedAt,
  };
}
export function noteItems(items: NoteItem[]) {
  return normalizeItems(items).map((row) => ({
    itemId: row.id,
    name: row.name,
    quantity: Number(row.quantity),
    unit: row.unit,
    detail: row.detail,
    estimatedUnitPrice: row.estimated ? Number(row.estimated) : 0,
    actualUnitPrice: row.actual !== "" ? Number(row.actual) : null,
    isPurchased: row.purchased,
  }));
}
export function nextNoteStatus(items: NoteItem[]): NoteStatus {
  const purchased = items.filter((i) => i.purchased).length;
  return purchased === items.length && items.length > 0
    ? "completed"
    : purchased
      ? "shopping"
      : "active";
}
export function notePayload(note: ShoppingNote) {
  if (!NOTE_STATUSES.includes(note.status)) throw Error("Invalid Note status.");
  return {
    title: note.title.trim(),
    category: note.category.trim() || "Shopping",
    items: noteItems(note.items),
    status: note.status,
  };
}
export interface NoteParams {
  page?: number;
  limit?: number;
  searchText?: string;
  status?: string;
  category?: string;
}
export async function getNotes(
  account: string,
  params: NoteParams = {},
  signal?: AbortSignal,
) {
  const input = { page: 1, limit: 8, ...params };
  if (
    !Number.isInteger(input.page) ||
    input.page < 1 ||
    !Number.isInteger(input.limit) ||
    input.limit < 1
  )
    throw Error("Invalid Notes page.");
  const data = unpack<{ notes: NoteRecord[]; totalNotes: number }>(
    (
      await api.get(`/note/single-user-notes/${encodeURIComponent(account)}`, {
        params: input,
        signal,
      })
    ).data,
  );
  if (
    !Array.isArray(data?.notes) ||
    !Number.isInteger(data.totalNotes) ||
    data.totalNotes < 0
  )
    throw Error("Invalid Notes list.");
  return {
    notes: data.notes.map((r) => noteRecord(r, account)),
    totalNotes: data.totalNotes,
  };
}
export async function getNote(
  id: string,
  account: string,
  signal?: AbortSignal,
) {
  const row = noteRecord(
    unpack(
      (await api.get(`/note/get-note/${encodeURIComponent(id)}`, { signal }))
        .data,
    ),
    account,
  );
  if (row.id !== id) throw Error("Unexpected Note ID.");
  return row;
}
export type NotePatch = {
  title?: string;
  category?: string;
  items?: ReturnType<typeof noteItems>;
  status?: NoteStatus;
};
export type NoteWrite =
  | { kind: "create"; note: ShoppingNote }
  | { kind: "update"; id: string; patch: NotePatch }
  | { kind: "delete"; id: string };
export async function writeNote(input: NoteWrite, account: string) {
  const response =
    input.kind === "create"
      ? await api.post("/note/create-note", notePayload(input.note))
      : input.kind === "update"
        ? await api.put(
            `/note/update-note/${encodeURIComponent(input.id)}`,
            input.patch,
          )
        : await api.delete(`/note/delete-note/${encodeURIComponent(input.id)}`);
  const row = noteRecord(unpack(response.data), account);
  if (input.kind !== "create" && row.id !== input.id)
    throw Error("Unexpected Note ID.");
  return row;
}
export async function convertNote(id: string, account: string) {
  const data = unpack<{
    note: NoteRecord;
    expense: {
      expenseId: string;
      expenseOf: string;
      userId: string;
      amount: number;
    };
  }>(
    (await api.post(`/note/convert-note-to-expense/${encodeURIComponent(id)}`))
      .data,
  );
  const note = noteRecord(data?.note, account);
  if (
    note.id !== id ||
    !note.expenseConverted ||
    data.expense?.userId !== account ||
    data.expense.expenseOf !== id ||
    data.expense.expenseId !== note.convertedExpenseId
  )
    throw Error("Unconfirmed Note conversion.");
  numeric(data.expense.amount);
  return note;
}
