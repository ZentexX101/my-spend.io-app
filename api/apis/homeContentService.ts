// Home promo is public content; the next alarm is private server-selected state, separate from inbox delivery.
import { reportRead, array, object, string } from "./reportService";
import type { NotificationSource } from "@/types/Notification";
export async function getPromos(signal?: AbortSignal) {
  return array(await reportRead("/images/get-all-promos", {}, signal))
    .filter((value) => object(value).promoFor === "mobile")
    .map((value) => {
      const row = object(value),
        url = string(row.url);
      if (!/^https?:\/\//i.test(url)) throw Error("Invalid promotion image.");
      return { id: string(row._id), url };
    });
}
export async function getLatestAlarm(account: string, signal?: AbortSignal) {
  const data = await reportRead("/alarm/get-latest-alarm", {}, signal);
  // Empty backend matches serialize as data:{} rather than alarm:[].
  const alarms = Array.isArray(data) ? data : object(data).alarm;
  const rows = alarms == null ? [] : array(alarms);
  if (!rows.length) return null;
  const row = object(rows[0]);
  if (row.userId !== account) throw Error("Invalid reminder owner.");
  const source = string(row.category).toLowerCase();
  if (!["expense", "product", "subscription", "loan"].includes(source))
    throw Error("Unknown reminder category.");
  const scheduledAt = Date.parse(string(row.alarmTime));
  if (!Number.isFinite(scheduledAt)) throw Error("Invalid reminder time.");
  return {
    id: string(row.alarmId),
    parentId: string(row.notificationOf),
    source: source as NotificationSource,
    title:
      typeof row.title === "string" && row.title
        ? row.title
        : "Upcoming reminder",
    message: typeof row.description === "string" ? row.description : "",
    scheduledAt,
  };
}
