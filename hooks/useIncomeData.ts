// Paginated log and ID detail queries share account ownership, not screen state.
import { getIncome, getIncomes, type IncomeParams } from "@/api/apis/incomeService";
import { useAuth } from "@/providers/AuthContexProvider";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
export function useIncomeLog(params: IncomeParams) {
  const { user, isLoading } = useAuth();
  return useInfiniteQuery({ queryKey: ["incomes",user?.userId,"log",params], enabled: !!user?.userId && !isLoading,
    initialPageParam:1, queryFn: ({ pageParam, signal }) => getIncomes(user!.userId,{...params,page:pageParam,limit:20},signal),
    getNextPageParam: (last, pages) => pages.length * 20 < last.totalIncome ? pages.length + 1 : undefined });
}
export function useIncomeDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({ queryKey:["incomes",user?.userId,"detail",id], enabled:!!user?.userId && !!id && !isLoading, queryFn:({signal})=>getIncome(id!,signal) });
}
