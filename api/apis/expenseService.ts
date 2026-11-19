// Expense create uses one optional binary image; edit is JSON (no file replacement contract).
import { parseDateOnly } from "@/utils/date";
import api from "@/utils/api";
import { unpack } from "./catalogService";
import type { ExpenseDraft } from "@/types/Transaction";
import type { ExpenseEntry, ExpenseCategoryOption } from "@/types/Expense";
export interface ExpenseRecord {
  expenseId: string;
  expenseName: string;
  amount: number;
  expenseDate: string;
  category: string;
  eventType?: string;
  transactionMethod?: string;
  transactionId?: string;
  description?: string;
  color?: string;
  expenseImage?: string;
  expenseOf?: string;
}
export interface ExpenseParams {
  page?: number;
  limit?: number;
  categories?: string;
  transactionMethods?: string;
  searchText?: string;
  startDate?: string;
  endDate?: string;
  noLimit?: boolean;
}
export interface ExpenseCollection {
  expenses: ExpenseRecord[];
  expensesWithoutLimit: ExpenseRecord[];
  totalExpenses: number;
}
export function expenseRecord(
  row: ExpenseRecord,
  categories: ExpenseCategoryOption[],
): ExpenseEntry {
  if (
    !row?.expenseId ||
    !Number.isFinite(row.amount) ||
    !parseDateOnly(row.expenseDate?.slice(0, 10)) ||
    !row.category
  )
    throw Error("Invalid Expense response.");
  return {
    id: row.expenseId,
    name: row.expenseName,
    amount: row.amount,
    date: row.expenseDate.slice(0, 10),
    category: categories.find(
      (item) => item.name.toLowerCase() === row.category.toLowerCase(),
    ) || { id: row.category, name: row.category, color: row.color },
    event: row.eventType || "Regular",
    paymentMethod: row.transactionMethod || "",
    transactionId: row.transactionId || "",
    notes: row.description || "",
    imageUrl: row.expenseImage,
  };
}
export function expensePayload(
  draft: ExpenseDraft,
  categories: ExpenseCategoryOption[],
) {
  if (!parseDateOnly(draft.date) || !Number.isFinite(Number(draft.amount)))
    throw Error("Invalid Expense date or amount.");
  return {
    expenseName: draft.name.trim(),
    amount: Number(draft.amount),
    expenseDate: draft.date + "T00:00:00.000Z",
    category: draft.category,
    eventType: draft.event.toLowerCase() || "regular",
    transactionMethod: draft.paymentMethod,
    transactionId: draft.transactionId,
    description: draft.notes.trim(),
    color: categories.find((row) => row.name === draft.category)?.color,
  };
}
// Filters/page belong to the Log; noLimit is only requested by full-collection consumers.
// totalExpenses is a count, not the amount shown by Overview/Home.
export async function getExpenses(
  userId: string,
  params: ExpenseParams = {},
  signal?: AbortSignal,
) {
  const data = unpack<ExpenseCollection>(
    (
      await api.get(
        `/expense/single-user-expense/${encodeURIComponent(userId)}`,
        { params: { page: 1, limit: 20, ...params }, signal },
      )
    ).data,
  );
  if (
    !Array.isArray(data.expenses) ||
    !Array.isArray(data.expensesWithoutLimit) ||
    !Number.isFinite(data.totalExpenses)
  )
    throw Error("Invalid Expense list.");
  return data;
}
// ID detail works independently of whichever Log page happens to be cached.
export async function getExpense(id: string, signal?: AbortSignal) {
  return unpack<ExpenseRecord>(
    (
      await api.get(`/expense/get-expense/${encodeURIComponent(id)}`, {
        signal,
      })
    ).data,
  );
}
export async function createExpense(
  draft: ExpenseDraft,
  categories: ExpenseCategoryOption[],
) {
  const form = new FormData();
  for (const [key, value] of Object.entries(expensePayload(draft, categories)))
    if (value !== undefined) form.append(key, String(value));
  if (draft.image?.uri)
    form.append("expenseImage", {
      uri: draft.image.uri,
      name: draft.image.name || "receipt.jpg",
      type: draft.image.mimeType || "image/jpeg",
    } as unknown as Blob);
  return unpack<ExpenseRecord>(
    (
      await api.post("/expense/create-expense", form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data,
  );
}
export async function editExpense(
  id: string,
  draft: ExpenseDraft,
  categories: ExpenseCategoryOption[],
) {
  return unpack<ExpenseRecord>(
    (
      await api.put(
        `/expense/update-expense/${encodeURIComponent(id)}`,
        expensePayload(draft, categories),
      )
    ).data,
  );
}
// Backend also owns linked alarm/image deletion; callers refetch after partial failures.
export async function deleteExpense(id: string) {
  return unpack<ExpenseRecord>(
    (await api.delete(`/expense/delete-expense/${encodeURIComponent(id)}`))
      .data,
  );
}
