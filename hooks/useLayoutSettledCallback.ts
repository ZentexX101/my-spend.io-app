// Runs queued UI work after viewport resizing has settled.
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const LAYOUT_SETTLE_MS = 220;

export function useLayoutSettledCallback<T>(
  callback: (value: T) => void,
  viewportHeight: number,
) {
  const callbackRef = useRef(callback);
  const pendingRef = useRef<{ value: T } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    clearTimer();
    pendingRef.current = null;
  }, [clearTimer]);

  const restartTimer = useCallback(() => {
    clearTimer();
    if (!pendingRef.current) return;

    timerRef.current = setTimeout(() => {
      timerRef.current = null;

      const pending = pendingRef.current;
      pendingRef.current = null;

      if (pending) callbackRef.current(pending.value);
    }, LAYOUT_SETTLE_MS);
  }, [clearTimer]);

  const schedule = useCallback(
    (value: T) => {
      pendingRef.current = { value };
      restartTimer();
    },
    [restartTimer],
  );

  // A later resize postpones opening instead of moving an already-visible popup.
  useLayoutEffect(() => {
    restartTimer();
  }, [viewportHeight, restartTimer]);

  useEffect(() => cancel, [cancel]);

  return { schedule, cancel };
}
