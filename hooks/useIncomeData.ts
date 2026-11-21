import { useLogTotal } from "@/hooks/useLogParams";
// Paginated log and ID detail queries share account ownership, not screen state.
import {
  getIncome,
  getIncomes,
  type IncomeParams,
} from "@/api/apis/incomeService";
import { useAuth } from "@/providers/AuthContexProvider";
import { useQuery } from "@tanstack/react-query";
export function useIncomeLog(params: IncomeParams) {
  const { user, isLoading } = useAuth();
  const request = { ...params, page: params.page ?? 1, limit: 10 };
  const query = useQuery({
    queryKey: ["incomes", user?.userId, "log", request],
    enabled: !!user?.userId && !isLoading,
    queryFn: ({ signal }) => getIncomes(user!.userId, request, signal),
  });
  const total = useLogTotal(user?.userId, request, query.data?.totalIncome);
  return { ...query, total, request };
}
export function useIncomeDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["incomes", user?.userId, "detail", id],
    enabled: !!user?.userId && !!id && !isLoading,
    queryFn: ({ signal }) => getIncome(id!, signal),
  });
}
