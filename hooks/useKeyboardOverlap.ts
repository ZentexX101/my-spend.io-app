// Measures keyboard overlap without double-counting Android's resized window.
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Platform, View, type KeyboardEvent } from "react-native";

const KEYBOARD_CLEARANCE = 12;

export function useKeyboardOverlap() {
  const containerRef = useRef<View>(null);
  const keyboardTopRef = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);
  const measureOverlap = useCallback(() => {
    containerRef.current?.measureInWindow((_x, y, _width, height) => {
      const top = keyboardTopRef.current;
      setOverlap(
        top === null ? 0 : Math.max(0, y + height - top) + KEYBOARD_CLEARANCE,
      );
    });
  }, []);
  useEffect(() => {
    const show = (event: KeyboardEvent) => {
      keyboardTopRef.current = event.endCoordinates.screenY;
      measureOverlap();
    };
    const shown = Keyboard.addListener("keyboardDidShow", show);
    const hidden = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTopRef.current = null;
      setOverlap(0);
    });
    const frame =
      Platform.OS === "ios"
        ? Keyboard.addListener("keyboardWillChangeFrame", show)
        : undefined;
    return () => {
      shown.remove();
      hidden.remove();
      frame?.remove();
    };
  }, [measureOverlap]);
  return { containerRef, overlap, measureOverlap };
}
