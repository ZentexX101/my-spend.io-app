// Observes existing Home cache reads; it never starts another API request.
import LoadingDots from "@/components/ui/LoadingDots";
import { useAuth } from "@/providers/AuthContexProvider";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";

export default function HomeRefreshDots({
  source,
  label,
  color,
  height = 20,
}: {
  source: "homeStats" | "expenses" | "subscriptions";
  label: string;
  color?: string;
  height?: number;
}) {
  const { user } = useAuth();
  const client = useQueryClient();
  const key =
    source === "homeStats"
      ? [source, user?.userId, "", ""]
      : [source, user?.userId, "collection"];
  const fetching = useIsFetching({ queryKey: key, exact: true });

  // Initial reads already have their skeletons; retain cached content on refetch.
  if (
    !user?.userId ||
    fetching === 0 ||
    client.getQueryData(key) === undefined
  ) {
    return null;
  }

  return <LoadingDots label={label} color={color} height={height} />;
}
