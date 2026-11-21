// Temporary CSV bytes reuse the existing native save/share flow; cancellation guards survive the picker.
import * as FileSystem from "expo-file-system/legacy";
import { exportFile } from "./exportFile";
import { logRecordsToCsv } from "./logCsv";
import type { ExportRecord, LogEntity } from "@/api/apis/logExportService";
let sequence = 0;
export async function exportLog(
  entity: LogEntity,
  rows: ExportRecord[],
  account: string,
  currency: string,
  guard: () => void,
) {
  guard();
  if (!FileSystem.cacheDirectory) throw Error("File storage is unavailable.");
  const uri = `${FileSystem.cacheDirectory}log-${Date.now()}-${++sequence}.csv`;
  try {
    await FileSystem.writeAsStringAsync(
      uri,
      logRecordsToCsv(entity, rows, account, currency),
      { encoding: FileSystem.EncodingType.UTF8 },
    );
    guard();
    return await exportFile(
      uri,
      `${entity.toLowerCase()}_data.csv`,
      "text/csv",
      guard,
    );
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
      () => undefined,
    );
  }
}
