// Mounted once under Auth. HTTP owns refresh; the socket always reads the latest native token after reconciliation.
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import * as SecureStore from "expo-secure-store";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAppActive } from "@/hooks/useAppActive";
import { getInboxCount } from "@/api/apis/notificationService";
import api from "@/utils/api";
import { startInboxSync, socketOrigin } from "@/utils/inboxSync";
export default function NotificationSync() {
  const { user, userToken, isLoading } = useAuth();
  const account = user?.userId;
  const active = useAppActive();
  const client = useQueryClient();
  useEffect(() => {
    if (!account || !userToken || isLoading || !active) return;
    let alive = true;
    let origin: string;
    try {
      origin = socketOrigin(api.defaults.baseURL || "");
    } catch {
      return;
    }
    const stop = startInboxSync({
      account,
      readToken: () => SecureStore.getItemAsync("token"),
      refresh: () =>
        client.fetchQuery({
          queryKey: ["inbox", account, "count"],
          staleTime: 0,
          retry: 1,
          queryFn: async ({ signal }) => {
            if (!alive) throw Error("Inactive inbox session.");
            const result = await getInboxCount(signal);
            if (!alive) throw Error("Inactive inbox session.");
            return result;
          },
        }),
      invalidate: () => {
        if (alive)
          void client.invalidateQueries({ queryKey: ["inbox", account] });
      },
      connect: (token) =>
        io(origin, {
          path: "/socket.io",
          auth: { token },
          transports: ["websocket", "polling"],
          reconnectionAttempts: 3,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 8000,
        }),
    });
    return () => {
      alive = false;
      stop();
    };
  }, [account, userToken, isLoading, active, client]);
  return null;
}
