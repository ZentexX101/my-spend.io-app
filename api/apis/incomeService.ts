// Income CRUD/list requests use backend incomeId; count and monetary totals stay distinct.
import api from "@/utils/api";
import { unpack } from "@/api/apis/catalogService";
import type { IncomeRecord } from "@/utils/incomeApi";
export interface IncomeParams { page?: number; limit?: number; startDate?: string; endDate?: string; categories?: string; transactionMethods?: string; searchText?: string }
export interface IncomeCollection { incomes: IncomeRecord[]; incomesWithoutLimit: IncomeRecord[]; totalIncome: number }
export async function getIncomes(userId: string, params: IncomeParams = {}, signal?: AbortSignal) {
  const response = await api.get(`/income/single-user/${encodeURIComponent(userId)}`, { params: { page:1, limit:20, ...params }, signal });
  const data = unpack<IncomeCollection>(response.data);
  if (!Array.isArray(data.incomes) || !Array.isArray(data.incomesWithoutLimit) || typeof data.totalIncome !== "number") throw Error("Invalid Income list.");
  return data;
}
export async function getIncome(id: string, signal?: AbortSignal) {
  return unpack<IncomeRecord>((await api.get(`/income/single-income/${encodeURIComponent(id)}`, { signal })).data);
}
export async function writeIncome(input: { id?: string; remove?: boolean; payload?: object }) {
  const response = input.remove ? await api.delete(`/income/delete-income/${encodeURIComponent(input.id!)}`)
    : input.id ? await api.put(`/income/update-income/${encodeURIComponent(input.id)}`, input.payload)
    : await api.post("/income/create-income", input.payload);
  return unpack<IncomeRecord>(response.data);
}
