// Optional once-per-session GitHub check; no installer permission, auth token or storage.
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Platform } from "react-native";
import {
  readApkUpdate,
  trustedApkUrl,
  type ApkUpdate,
} from "@/utils/apkUpdate";

export default function useApkUpdate(enabled: boolean) {
  const checked = useRef(false);
  const mounted = useRef(false);
  const launching = useRef(false);
  const [offer, setOffer] = useState<ApkUpdate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || Platform.OS !== "android" || checked.current) return;
    let current = true;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      const check = async () => {
        try {
          // Installed binary version, never the newer JS/Expo manifest's versionCode.
          const application =
            // eslint-disable-next-line @typescript-eslint/no-require-imports -- Old binaries may lack this native module.
            require("expo-application") as typeof import("expo-application");
          const code = Number(application.nativeBuildVersion);
          if (!Number.isSafeInteger(code) || code < 1) return;
          timeout = setTimeout(() => controller.abort(), 8000);
          const result = await readApkUpdate(code, controller.signal);
          if (current && !controller.signal.aborted) setOffer(result);
        } catch {
          // Missing manifest/native module, offline and malformed metadata never block app use.
        } finally {
          if (timeout) clearTimeout(timeout);
          if (current) checked.current = true;
        }
      };
      void check();
    }, 3000);
    return () => {
      current = false;
      clearTimeout(timer);
      if (timeout) clearTimeout(timeout);
      controller.abort();
    };
  }, [enabled]);

  const dismiss = useCallback(() => {
    if (!launching.current) setOffer(null);
  }, []);

  const startUpdate = useCallback(async () => {
    if (!offer || launching.current || !trustedApkUrl(offer.apkUrl)) return;
    launching.current = true;
    setBusy(true);
    setError(null);
    try {
      await Linking.openURL(offer.apkUrl);
      if (mounted.current) setOffer(null);
    } catch {
      if (mounted.current)
        setError("The download link could not be opened. Please try again.");
    } finally {
      launching.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [offer]);

  return {
    available: !!offer,
    storeVersion: offer?.versionName ?? null,
    message: offer?.message,
    busy,
    error,
    dismiss,
    startUpdate,
  };
}
