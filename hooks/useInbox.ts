// Focused list polling; root NotificationSync is the single count/socket polling owner.
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "@react-navigation/native";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAppActive } from "./useAppActive";
import { useAlertDialog } from "./useAlertDialog";
import { getErrorMessage } from "@/utils/errrorHandler";
import {
  getInbox,
  getInboxCount,
  readAllInbox,
  readInboxMessage,
  type InboxMessage,
} from "@/api/apis/notificationService";
// Headers observe the root-owned count cache; only their open panel enables the feed.
// Defaults retain the existing full-page RecentNotifications refresh behavior.
export function useInbox({
  enabled: visible = true,
  poll = true,
  countEnabled = visible,
}: { enabled?: boolean; poll?: boolean; countEnabled?: boolean } = {}) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const active = useAppActive();
  const enabled = !!account && !isLoading && active;
  const focused = useIsFocused();
  const client = useQueryClient();
  const { showError } = useAlertDialog();
  const list = useQuery({
    queryKey: ["inbox", account, "recent"],
    enabled: enabled && focused && visible,
    staleTime: 30000,
    refetchInterval: enabled && focused && visible && poll ? 60000 : false,
    refetchIntervalInBackground: false,
    queryFn: ({ signal }) => getInbox(account!, signal),
  });
  const count = useQuery({
    queryKey: ["inbox", account, "count"],
    enabled: enabled && focused && countEnabled,
    staleTime: 30000,
    queryFn: ({ signal }) => getInboxCount(signal),
  });
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: (id: string | null) =>
      id ? readInboxMessage(account!, id) : readAllInbox(),
  });
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const mark = async (row?: InboxMessage) => {
    if (lock.current || !account || owner.current !== account || row?.isRead)
      return;
    if (row && row.userId !== account) return;
    if (!row && !(count.data?.unreadCount ?? list.data?.unreadCount)) return;
    lock.current = true;
    setBusy(true);
    try {
      await mutation.mutateAsync(row?.notificationId || null);
    } catch (error) {
      if (owner.current === account)
        showError(getErrorMessage(error, "Unable to mark notification read."));
    } finally {
      if (owner.current === account) {
        void client.invalidateQueries({ queryKey: ["inbox", account] });
      }
      setBusy(false);
      lock.current = false;
    }
  };
  return {
    available: enabled && focused,
    messages: list.data?.notifications || [],
    unread: count.data?.unreadCount ?? list.data?.unreadCount,
    loading: list.isPending,
    error: list.error || count.error,
    refreshing: list.isFetching,
    busy,
    mark,
    retry: () => {
      void list.refetch();
      void count.refetch();
    },
  };
}
