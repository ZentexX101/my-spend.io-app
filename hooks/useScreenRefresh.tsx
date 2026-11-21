// A focused read screen reuses the Home trigger-only gesture; existing regions own results/errors.
import { useRef } from "react";
import { RefreshControl, View } from "react-native";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "@react-navigation/native";
import { useAuth } from "@/providers/AuthContexProvider";
import LoadingDots from "@/components/ui/LoadingDots";
import InlineRetry from "@/components/ui/InlineRetry";
import {
  refreshScreenQueries,
  matchesRefreshScope,
  type RefreshScope,
} from "@/utils/queryRefresh";
import usePullToRefresh from "./usePullToRefresh";
import { useAppActive } from "./useAppActive";

function RefreshFeedback({
  keys,
  enabled,
  showErrors,
}: {
  keys: RefreshScope[];
  enabled: boolean;
  showErrors: boolean;
}) {
  const client = useQueryClient();
  // This observer starts no requests and isolates fetching updates from expensive chart parents.
  const fetching = useIsFetching({
    type: "active",
    predicate: (query) =>
      enabled &&
      query.state.data !== undefined &&
      keys.some((scope) => matchesRefreshScope(scope, query)),
  });
  const failed =
    showErrors &&
    enabled &&
    client.getQueryCache().findAll({
      type: "active",
      predicate: (query) =>
        query.state.data !== undefined &&
        query.state.status === "error" &&
        keys.some((scope) => matchesRefreshScope(scope, query)),
    }).length > 0;
  return (
    <View>
      <View style={{ height: 16 }}>
        {fetching > 0 && (
          <LoadingDots label="Refreshing screen data" height={16} />
        )}
      </View>
      {failed && !fetching && (
        <InlineRetry
          message="Could not refresh these details."
          onRetry={() => {
            void refreshScreenQueries(client, keys);
          }}
        />
      )}
    </View>
  );
}

// Scopes omit the account slot: ["notes", "list", params] becomes ["notes", account, "list", params].
export default function useScreenRefresh(
  scopes: RefreshScope[],
  enabled = true,
  showErrors = false,
) {
  const { user, isLoading } = useAuth();
  const focused = useIsFocused();
  const foreground = useAppActive();
  const client = useQueryClient();
  const account = user?.userId;
  const allowed =
    enabled &&
    focused &&
    foreground &&
    !!account &&
    !isLoading &&
    scopes.length > 0;
  const keys: RefreshScope[] = scopes.map((scope) => {
    const prefix = "queryKey" in scope;
    const [family, ...rest] = prefix ? scope.queryKey : scope;
    const queryKey = [family, account, ...rest];
    return prefix ? { queryKey, exact: false } : queryKey;
  });
  const current = useRef({ account, allowed });
  current.current = { account, allowed };
  const pull = usePullToRefresh(async () => {
    if (
      !allowed ||
      !current.current.allowed ||
      current.current.account !== account
    )
      return;
    await refreshScreenQueries(client, keys);
  });
  return {
    control: allowed ? (
      <RefreshControl
        refreshing={pull.refreshing}
        onRefresh={pull.onRefresh}
        tintColor="#00A46B"
        colors={["#00A46B"]}
      />
    ) : undefined,
    feedback: scopes.length ? (
      <RefreshFeedback keys={keys} enabled={allowed} showErrors={showErrors} />
    ) : null,
  };
}
