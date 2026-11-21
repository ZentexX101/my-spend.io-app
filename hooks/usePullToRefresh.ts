// Pull feedback ends next frame; sections own actual loading feedback.
import { useCallback, useEffect, useRef, useState } from "react";

export default function usePullToRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const feedbackFrame = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;

      if (feedbackFrame.current !== null) {
        cancelAnimationFrame(feedbackFrame.current);
      }
    };
  }, []);

  const onRefresh = useCallback(() => {
    if (inFlight.current) return;

    inFlight.current = true;
    setRefreshing(true);

    feedbackFrame.current = requestAnimationFrame(() => {
      feedbackFrame.current = null;

      if (mounted.current) {
        setRefreshing(false);
      }
    });

    // Block repeated pulls until the actual requests settle.
    void Promise.allSettled([Promise.resolve().then(refresh)]).then(() => {
      inFlight.current = false;
    });
  }, [refresh]);

  return { refreshing, onRefresh };
}
