// Exports original file bytes; previews/crops never become the download source.
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

let sequence = 0;

export async function exportFile(
  uri: string,
  name: string,
  mimeType: string,
  assertCurrent: () => void = () => {},
): Promise<"saved" | "shared" | "cancelled"> {
  if (!FileSystem.cacheDirectory)
    throw new Error("File storage is unavailable.");
  const safeName = name.replace(/[\\/]/g, "-");
  const temporaryDirectory = `${FileSystem.cacheDirectory}myspend-export-${Date.now()}-${++sequence}/`;
  const temporaryUri = `${temporaryDirectory}${safeName}`;

  try {
    assertCurrent();
    await FileSystem.makeDirectoryAsync(temporaryDirectory, {
      intermediates: true,
    });
    if (/^https?:\/\//i.test(uri)) {
      const result = await FileSystem.downloadAsync(uri, temporaryUri);
      if (result.status < 200 || result.status >= 300) {
        throw new Error(
          "The original file could not be downloaded. Please retry.",
        );
      }
    } else if (/^(file|content):\/\//i.test(uri)) {
      await FileSystem.copyAsync({ from: uri, to: temporaryUri });
    } else {
      throw new Error("This file location is not supported for export.");
    }

    if (Platform.OS === "android") {
      assertCurrent();
      const permission =
        await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!permission.granted) return "cancelled";
      assertCurrent();
      const base64 = await FileSystem.readAsStringAsync(temporaryUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      assertCurrent();
      const target = await FileSystem.StorageAccessFramework.createFileAsync(
        permission.directoryUri,
        safeName,
        mimeType,
      );
      try {
        assertCurrent();
        await FileSystem.writeAsStringAsync(target, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        assertCurrent();
      } catch (error) {
        // A failed write should not leave an empty exported document.
        await FileSystem.deleteAsync(target, { idempotent: true }).catch(
          () => undefined,
        );
        throw error;
      }
      return "saved";
    }

    if (!(await Sharing.isAvailableAsync())) {
      throw new Error("Saving/sharing files is not available on this device.");
    }
    assertCurrent();
    await Sharing.shareAsync(temporaryUri, { mimeType, dialogTitle: safeName });
    // Opening a share sheet is not proof that the user saved the file.
    return "shared";
  } finally {
    await FileSystem.deleteAsync(temporaryDirectory, {
      idempotent: true,
    }).catch(() => undefined);
  }
}
