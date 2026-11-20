// Reuses account cache and screen/foreground lifetime; alarm writes invalidate this family.
import { useAuth } from "@/providers/AuthContexProvider";
import { useAppActive } from "./useAppActive";
import { useIsFocused } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { getLatestAlarm } from "@/api/apis/homeContentService";
export function useLatestAlarm() {
  const { user, isLoading } = useAuth(),
    focused = useIsFocused(),
    active = useAppActive();
  return useQuery({
    queryKey: ["latestAlarm", user?.userId],
    enabled: !!user?.userId && !isLoading && focused && active,
    queryFn: ({ signal }) => getLatestAlarm(user!.userId, signal),
    refetchInterval: focused && active ? 60000 : false,
    retry: 1,
  });
}
