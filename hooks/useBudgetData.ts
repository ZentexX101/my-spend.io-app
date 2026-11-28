// Each selected month has independent cached reads; background refetch cannot initialize another month's draft.
import { useAuth } from "@/providers/AuthContexProvider";
import { useQuery } from "@tanstack/react-query";
import {
  getBudget,
  getBudgetSummary,
  getBudgetInsight,
} from "@/api/apis/budgetService";
export function useBudgetMonth(month: string) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  return useQuery({
    queryKey: ["budgets", account, month, "detail"],
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getBudget(month, account!, signal),
    retry: 1,
  });
}
export function useBudgetSummary(month: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["budgets", user?.userId, month, "summary"],
    enabled: !!user?.userId && !isLoading,
    queryFn: ({ signal }) => getBudgetSummary(month, signal),
    retry: 1,
  });
}
export function useBudgetInsight(month: string, enabled = true) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["budgets", user?.userId, month, "insight"],
    enabled: enabled && !!user?.userId && !isLoading,
    queryFn: ({ signal }) => getBudgetInsight(month, signal),
    retry: 1,
  });
}
