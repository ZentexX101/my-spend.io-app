// Creates a short-lived CSV source, then uses the shared Android-save/iOS-share flow.
import * as FileSystem from "expo-file-system/legacy";
import { exportFile } from "@/utils/exportFile";
import { notificationEntriesToCsv } from "@/utils/notification";
import type { NotificationEntry } from "@/types/Notification";
let sequence = 0;
export async function exportNotifications(entries: NotificationEntry[]) {
  if (!FileSystem.cacheDirectory)
    throw new Error("File storage is unavailable.");
  const uri = `${FileSystem.cacheDirectory}reminders-${Date.now()}-${++sequence}.csv`;
  try {
    await FileSystem.writeAsStringAsync(
      uri,
      notificationEntriesToCsv(entries),
      { encoding: FileSystem.EncodingType.UTF8 },
    );
    return await exportFile(uri, "myspend-reminders.csv", "text/csv");
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
      () => undefined,
    );
  }
}
