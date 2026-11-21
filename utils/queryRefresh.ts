// Select only mounted, enabled reads in explicit screen scopes; never clear or mutate cache.
import {
  matchQuery,
  type QueryClient,
  type QueryKey,
  type Query,
} from "@tanstack/react-query";

export type RefreshScope = QueryKey | { queryKey: QueryKey; exact: false };

export function matchesRefreshScope(scope: RefreshScope, query: Query) {
  return matchQuery(
    "queryKey" in scope ? scope : { queryKey: scope, exact: true },
    query,
  );
}

export function refreshScreenQueries(
  client: QueryClient,
  keys: RefreshScope[],
) {
  const reads = client.getQueryCache().findAll({
    type: "active",
    predicate: (query) =>
      keys.some((scope) => matchesRefreshScope(scope, query)),
  });
  // Cache enumeration deduplicates overlapping scopes. Joining a running read avoids restarts.
  return Promise.allSettled(
    reads.map(({ queryKey }) =>
      client.refetchQueries(
        { queryKey, exact: true, type: "active" },
        { cancelRefetch: false },
      ),
    ),
  );
}
