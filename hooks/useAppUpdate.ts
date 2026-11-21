// Optional Android store check, once per mounted app session. No auth/storage or OTA side effects.
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

type Updater = Pick<
  typeof import("expo-in-app-updates"),
  "checkForUpdate" | "startUpdate"
>;

export default function useAppUpdate(enabled: boolean) {
  const checked = useRef(false);
  const mounted = useRef(false);
  const launching = useRef(false);
  const updater = useRef<Updater | null>(null);
  const [available, setAvailable] = useState(false);
  const [storeVersion, setStoreVersion] = useState<string | null>(null);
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
    let active = true;
    // This delay schedules optional work only; it never gates navigation or the splash.
    const timer = setTimeout(() => {
      checked.current = true;
      const check = async () => {
        try {
          // Keep evaluation inside try: old development binaries do not contain the native module.
          // eslint-disable-next-line @typescript-eslint/no-require-imports -- Native import must be synchronous and guarded.
          updater.current = require("expo-in-app-updates") as Updater;
          const result = await updater.current.checkForUpdate();
          if (!active || !result.updateAvailable) return;
          // Match office's immediate flow only when Play allows it; do not silently change policy.
          if (!result.immediateAllowed) return;
          setStoreVersion(result.storeVersion || null);
          setAvailable(true);
        } catch {
          // Offline, unpublished app and missing native module are normal nonblocking startup outcomes.
        }
      };
      void check();
    }, 3000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enabled]);

  const dismiss = useCallback(() => {
    if (!launching.current) setAvailable(false);
  }, []);

  const startUpdate = useCallback(async () => {
    if (!updater.current || launching.current) return;
    launching.current = true;
    setBusy(true);
    setError(null);
    try {
      const started = await updater.current.startUpdate(true);
      if (!mounted.current) return;
      // The native return value confirms launching the Play UI, not successful installation.
      if (started) setAvailable(false);
      else setError("The update could not be started. Please try again later.");
    } catch {
      if (mounted.current)
        setError("The update could not be started. Please try again later.");
    } finally {
      launching.current = false;
      if (mounted.current) setBusy(false);
    }
  }, []);

  return { available, storeVersion, busy, error, dismiss, startUpdate };
}
