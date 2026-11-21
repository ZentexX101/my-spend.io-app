import LoadingPulse from "@/components/ui/LoadingPulse";
import { getErrorMessage } from "@/utils/errrorHandler";
// Independent account/filter queries: loading/error is local to a region; initial placeholders replay for every fetch.
import { reportRead } from "@/api/apis/reportService";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAppActive } from "@/hooks/useAppActive";
import ScalePressable from "@/components/ui/ScalePressable";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { enqueueReportMount } from "@/utils/reportMountQueue";
import ReportSummarySkeleton, {
  isReportSummary,
} from "./ReportSummarySkeleton";
import { Text, View } from "react-native";
import ReportRangeField from "./ReportRangeField";
import type { ReportRange } from "@/utils/reports";
export default function RemoteReport<T>({
  path,
  params = {},
  parse,
  active,
  children,
  height = 280,
  filter,
}: {
  path: string;
  params?: Record<string, string>;
  parse: (value: unknown) => T;
  active: boolean;
  children: (data: T) => ReactNode;
  height?: number;
  filter?: {
    title: string;
    value: ReportRange;
    onChange: (value: ReportRange) => void;
    kind?: "category" | "chart" | "expensePie";
  };
}) {
  const { user, isLoading } = useAuth();
  const foreground = useAppActive();
  const query = useQuery({
    queryKey: ["reports", user?.userId, path, params],
    enabled: !!user?.userId && !isLoading && active && foreground,
    queryFn: async ({ signal }) =>
      parse(await reportRead(path, params, signal)),
    staleTime: 60000,
    retry: 1,
  });
  const summary = isReportSummary(path);
  const identity = JSON.stringify([user?.userId, path, params]);
  const [mountedIdentity, setMountedIdentity] = useState<string | null>(null);
  const renderContent = summary || mountedIdentity === identity;
  useEffect(() => {
    if (
      summary ||
      !active ||
      !foreground ||
      query.data === undefined ||
      mountedIdentity === identity
    )
      return;
    return enqueueReportMount(() => setMountedIdentity(identity));
  }, [summary, active, foreground, query.data, identity, mountedIdentity]);
  return (
    <View style={!summary ? { minHeight: height } : undefined}>
      {(query.isFetching || query.data === undefined || !renderContent) && filter && (
        <View className="flex-row items-center gap-2 py-2">
          <Text className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
            {filter.title}
          </Text>
          <ReportRangeField
            title={filter.title + " period"}
            active={active}
            value={filter.value}
            onChange={filter.onChange}
            kind={filter.kind}
          />
        </View>
      )}
      {query.isError && (
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Retry report section"
          onPress={() => void query.refetch()}
          className="min-h-11 justify-center"
        >
          <Text className="text-xs text-validationError">
            {getErrorMessage(query.error)} Tap to retry.
          </Text>
        </ScalePressable>
      )}
      {!query.isFetching && query.data !== undefined && renderContent ? (
        children(query.data)
      ) : summary && (query.isFetching || !query.isError) ? (
        <ReportSummarySkeleton path={path} active={active} />
      ) : query.isFetching || !query.isError ? (
        <LoadingPulse active={active}
          accessibilityLabel="Loading report section"
          accessibilityState={{ busy: true }}
          className="rounded-2xl bg-inputField"
          style={{ height }}
        />
      ) : null}
    </View>
  );
}
