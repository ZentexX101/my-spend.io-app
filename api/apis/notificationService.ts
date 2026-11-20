// Inbox NTF records are distinct from scheduled alarms; owner is derived by the authenticated backend.
import api from "@/utils/api";
import { unpack } from "./catalogService";
export interface InboxMessage {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  channels: ("notification" | "push")[];
  isRead: boolean;
  createdAt?: string;
  deliveredAt?: string;
  alarmId?: string | null;
  notificationOf?: string | null;
}
export interface InboxPage {
  notifications: InboxMessage[];
  totalNotifications: number;
  unreadCount: number;
}
function count(value: number) {
  if (!Number.isInteger(value) || value < 0)
    throw Error("Invalid notification count.");
  return value;
}
function record(row: InboxMessage, account: string) {
  if (
    !row?.notificationId ||
    row.userId !== account ||
    typeof row.title !== "string" ||
    typeof row.message !== "string" ||
    typeof row.isRead !== "boolean" ||
    !Array.isArray(row.channels) ||
    row.channels.some((c) => c !== "notification" && c !== "push")
  )
    throw Error("Invalid inbox message.");
  return row;
}
export async function getInbox(account: string, signal?: AbortSignal) {
  const data = unpack<InboxPage>(
    (
      await api.get("/notification/my-notifications", {
        params: { page: 1, limit: 8 },
        signal,
      })
    ).data,
  );
  if (!Array.isArray(data?.notifications))
    throw Error("Invalid inbox response.");
  count(data.totalNotifications);
  count(data.unreadCount);
  data.notifications.forEach((row) => record(row, account));
  return data;
}
export async function getInboxCount(signal?: AbortSignal) {
  const data = unpack<{ unreadCount: number }>(
    (await api.get("/notification/unread-count", { signal })).data,
  );
  count(data?.unreadCount);
  return data;
}
export async function readInboxMessage(account: string, id: string) {
  const row = record(
    unpack<InboxMessage>(
      (await api.patch("/notification/mark-read/" + encodeURIComponent(id)))
        .data,
    ),
    account,
  );
  if (row.notificationId !== id || !row.isRead)
    throw Error("Read status was not confirmed.");
}
export async function readAllInbox() {
  unpack<null>((await api.patch("/notification/mark-all-read")).data);
}
export function inboxTime(row: InboxMessage, now = Date.now()) {
  const stamp = Date.parse(row.deliveredAt || row.createdAt || "");
  if (!Number.isFinite(stamp)) return "Time unavailable";
  const minutes = Math.floor(Math.max(0, now - stamp) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + " min ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + " hr ago";
  if (minutes < 2880) return "Yesterday";
  return new Date(stamp).toLocaleDateString();
}
