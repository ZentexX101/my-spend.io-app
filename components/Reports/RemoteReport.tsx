import { getErrorMessage } from "@/utils/errrorHandler";
// Independent account/filter queries: loading/error is local to a region; cached values remain mounted.
import { reportRead } from "@/api/apis/reportService";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAppActive } from "@/hooks/useAppActive";
import ScalePressable from "@/components/ui/ScalePressable";
import { useQuery } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { Text, View } from "react-native";
import ReportRangeField from "./ReportRangeField";
import type { ReportRange } from "@/utils/reports";
export default function RemoteReport<T>({
  path,
  params = {},
  parse,
  active,
  children,
  height = 100,
  onUnavailable,
  filter,
}: {
  path: string;
  params?: Record<string, string>;
  parse: (value: unknown) => T;
  active: boolean;
  children: (data: T) => ReactNode;
  height?: number;
  onUnavailable?: () => void;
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
  // Income's retained route cover must expose a real Retry state when its first chart request fails.
  useEffect(() => {
    if (active && query.isError) onUnavailable?.();
  }, [active, query.isError, onUnavailable]);
  return (
    <View>
      {query.data === undefined && filter && (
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
      {query.data !== undefined ? (
        children(query.data)
      ) : !query.isError ? (
        <View
          accessibilityLabel="Loading report section"
          accessibilityState={{ busy: true }}
          className="rounded-2xl bg-inputField"
          style={{ height }}
        />
      ) : null}
    </View>
  );
}
