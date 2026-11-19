// Website Home uses the Expense aggregate route for income/expense/balance together.
import { useAuth } from "@/providers/AuthContexProvider";
import { useQuery } from "@tanstack/react-query";
import api from "@/utils/api";
import { unpack } from "@/api/apis/catalogService";
export interface HomeStats { totalIncome: number; totalExpense: number; remainingBalance: number; dateRange: { startDate: string; endDate: string }; topCategories: { category: string; amount: number; change?: number }[] }
export function useHomeStats(startDate = "", endDate = "") {
  const { user, isLoading } = useAuth();
  return useQuery({ queryKey: ["homeStats", user?.userId, startDate, endDate], enabled: !!user?.userId && !isLoading,
    queryFn: async ({ signal }) => {
      const response = await api.get(`/expense/single-user-expense/${encodeURIComponent(user!.userId)}`, { signal, params: { page:1, limit:1, startDateForStats:startDate, endDateForStats:endDate } });
      const data = unpack<HomeStats>(response.data);
      if (![data.totalIncome,data.totalExpense,data.remainingBalance].every(Number.isFinite)) throw Error("Invalid dashboard totals.");
      return data;
    } });
}
