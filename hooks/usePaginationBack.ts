// Android system Back is page-local; native Modals retain their own Back priority.
import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { BackHandler, Keyboard, Platform } from "react-native";
import { pageBackTarget } from "@/utils/pagination";
export default function usePaginationBack(
  page: number,
  change: (page: number) => void,
  closeOverlay?: () => boolean,
  blocked = false,
) {
  const current = useRef({ page, change, closeOverlay, blocked });
  current.current = { page, change, closeOverlay, blocked };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          const value = current.current;
          if (value.blocked) return false;
          const target = pageBackTarget(
            value.page,
            value.closeOverlay?.() ?? false,
            Keyboard.isVisible(),
          );
          if (target === "overlay") return true;
          if (target === "keyboard") {
            Keyboard.dismiss();
            return true;
          }
          if (target === null) return false;
          value.page = target; // repeated Back before the next render still decrements once each time.
          value.change(target);
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );
}
