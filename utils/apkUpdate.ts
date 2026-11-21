// Public release metadata is separate from authenticated financial API traffic.
export const APK_UPDATE_MANIFEST =
  "https://raw.githubusercontent.com/Minhaj-47/myspend-app-releases/main/update.json";
const RELEASE_PREFIX = "/Minhaj-47/myspend-app-releases/releases/download/";
const MAX_MANIFEST_LENGTH = 8192;

export interface ApkUpdate {
  versionCode: number;
  versionName: string;
  message: string;
  apkUrl: string;
}

export function trustedApkUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    const parts = url.pathname.slice(RELEASE_PREFIX.length).split("/");
    return (
      url.protocol === "https:" &&
      url.hostname === "github.com" &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname.startsWith(RELEASE_PREFIX) &&
      parts.length === 2 &&
      parts.every(
        (part) =>
          /^[a-zA-Z0-9._-]+$/.test(part) && part !== "." && part !== "..",
      ) &&
      parts[1].toLowerCase().endsWith(".apk")
    );
  } catch {
    return false;
  }
}

export function newerApk(
  value: unknown,
  installedCode: number,
): ApkUpdate | null {
  if (
    !Number.isSafeInteger(installedCode) ||
    installedCode < 1 ||
    !value ||
    typeof value !== "object"
  )
    return null;
  const row = value as Record<string, unknown>;
  if (
    !Number.isSafeInteger(row.versionCode) ||
    (row.versionCode as number) <= installedCode ||
    typeof row.versionName !== "string" ||
    !row.versionName.trim() ||
    row.versionName.length > 64 ||
    typeof row.message !== "string" ||
    row.message.length > 1000 ||
    !trustedApkUrl(row.apkUrl)
  )
    return null;
  return {
    versionCode: row.versionCode as number,
    versionName: row.versionName.trim(),
    message: row.message.trim(),
    apkUrl: row.apkUrl,
  };
}

export async function readApkUpdate(
  installedCode: number,
  signal: AbortSignal,
): Promise<ApkUpdate | null> {
  const response = await fetch(APK_UPDATE_MANIFEST, {
    signal,
    credentials: "omit",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw Error("Update metadata unavailable.");
  const declaredSize = Number(response.headers.get("content-length"));
  if (declaredSize > MAX_MANIFEST_LENGTH)
    throw Error("Update metadata too large.");
  const text = await response.text();
  if (text.length > MAX_MANIFEST_LENGTH)
    throw Error("Update metadata too large.");
  return newerApk(JSON.parse(text), installedCode);
}
