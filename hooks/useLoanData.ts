// Independent Loan ID reads share collection/alarm caches without requiring a visible Log row.
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import { getLoan, loanRecord } from "@/api/apis/loanService";
import { getCategoryAlarms, alarmSetup } from "@/api/apis/alarmService";
export function useLoanDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["loans", user?.userId, "detail", id],
    enabled: !!user && !!id && !isLoading,
    queryFn: ({ signal }) => getLoan(id!, signal),
  });
}
// Details/Edit do not wait for every collection page to hydrate; alarm history shares the provider cache key.
export function useSavedLoan(id?: string) {
  const { user, isLoading } = useAuth();
  const detail = useLoanDetail(id);

  const alarms = useQuery({
    queryKey: ["loanAlarms", user?.userId],
    enabled: !!user && !isLoading,
    queryFn: ({ signal }) => getCategoryAlarms("Loan", signal),
  });
  return {
    entry: detail.data
      ? {
          ...loanRecord(detail.data),
          alert: alarmSetup(
            (alarms.data || []).filter(
              (row) => row.notificationOf === detail.data.loanId,
            ),
          ),
        }
      : null,
    loading: !!id && (detail.isPending || alarms.isPending),
    error: detail.error || alarms.error,
    refetch: async () => {
      const result = await detail.refetch();
      void alarms.refetch();
      if (result.error) return null;
      return result.data ? loanRecord(result.data) : null;
    },
  };
}
