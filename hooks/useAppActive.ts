// Share foreground detection without background polling or native notification permissions.
import { useEffect, useState } from "react";
import { AppState } from "react-native";
export function useAppActive() {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => sub.remove();
  }, []);
  return active;
}
