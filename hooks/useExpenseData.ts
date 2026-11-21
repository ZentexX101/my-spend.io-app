import { useLogTotal } from "@/hooks/useLogParams";
// Paginated Expense reads and ID detail share the authenticated account boundary.
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  getExpense,
  getExpenses,
  type ExpenseParams,
} from "@/api/apis/expenseService";
export function useExpenseLog(params: ExpenseParams) {
  const { user, isLoading } = useAuth();
  const request = { ...params, page: params.page ?? 1, limit: 10 };
  const query = useQuery({
    queryKey: ["expenses", user?.userId, "log", request],
    enabled: !!user?.userId && !isLoading,
    queryFn: ({ signal }) => getExpenses(user!.userId, request, signal),
  });
  const total = useLogTotal(user?.userId, request, query.data?.totalExpenses);
  return { ...query, total, request };
}
export function useExpenseDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["expenses", user?.userId, "detail", id],
    enabled: !!user && !!id && !id.startsWith("expense-preview-") && !isLoading,
    queryFn: ({ signal }) => getExpense(id!, signal),
  });
}
