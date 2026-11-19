// Paginated Expense reads and ID detail share the authenticated account boundary.
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  getExpense,
  getExpenses,
  type ExpenseParams,
} from "@/api/apis/expenseService";
export function useExpenseLog(params: ExpenseParams) {
  const { user, isLoading } = useAuth();
  return useInfiniteQuery({
    queryKey: ["expenses", user?.userId, "log", params],
    enabled: !!user && !isLoading,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getExpenses(
        user!.userId,
        { ...params, page: pageParam, limit: 20 },
        signal,
      ),
    getNextPageParam: (last, pages) =>
      pages.length * 20 < last.totalExpenses ? pages.length + 1 : undefined,
  });
}
export function useExpenseDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["expenses", user?.userId, "detail", id],
    enabled: !!user && !!id && !id.startsWith("expense-preview-") && !isLoading,
    queryFn: ({ signal }) => getExpense(id!, signal),
  });
}
