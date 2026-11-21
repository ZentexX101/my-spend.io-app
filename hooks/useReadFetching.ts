// Observe existing account-scoped reads for data-slot loaders; never start a request.
import { useIsFetching } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import { matchesRefreshScope, type RefreshScope } from "@/utils/queryRefresh";

export default function useReadFetching(scopes: RefreshScope[], enabled = true) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const keys: RefreshScope[] = scopes.map((scope) => {
    const prefix = "queryKey" in scope;
    const [family, ...rest] = prefix ? scope.queryKey : scope;
    const queryKey = [family, account, ...rest];
    return prefix ? { queryKey, exact: false } : queryKey;
  });
  return useIsFetching({
    type: "active",
    predicate: (query) =>
      enabled &&
      !!account &&
      !isLoading &&
      keys.some((scope) => matchesRefreshScope(scope, query)),
  }) > 0;
}
