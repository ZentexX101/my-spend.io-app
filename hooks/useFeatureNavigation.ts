// Prevent duplicate pushes from rapid taps; returning from a route or sheet unlocks navigation.
import { useCallback, useRef } from "react";
import { useFocusEffect, useRouter, type Href } from "expo-router";
export function useFeatureNavigation() {
  const router = useRouter();
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
    }, []),
  );
  return (href: Href) => {
    if (leaving.current) return;
    leaving.current = true;
    router.push(href);
  };
}
