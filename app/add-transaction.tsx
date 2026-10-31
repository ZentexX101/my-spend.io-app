// Presents Add Transaction and reserves any space covered by the keyboard.
import { AddTransactionSheet } from "@/components/Transactions/AddTransactionSheet";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  View,
  type KeyboardEvent,
} from "react-native";

const BACKDROP_COLOR = "rgba(0, 0, 0, 0.48)";
const KEYBOARD_CLEARANCE = 12;

export default function AddTransactionModal() {
  const router = useRouter();

  const containerRef = useRef<View>(null);
  const keyboardTopRef = useRef<number | null>(null);

  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const [availableHeight, setAvailableHeight] = useState(0);

  const updateKeyboardOverlap = useCallback(() => {
    containerRef.current?.measureInWindow((_x, y, _width, height) => {
      const keyboardTop = keyboardTopRef.current;

      if (keyboardTop === null) {
        setKeyboardOverlap(0);
        return;
      }

      // Subtract only the portion actually covered by the keyboard.
      // If Android already resized the container, this becomes zero.
      const containerBottom = y + height;
      // Leave a small gap between the sheet and the keyboard.
      setKeyboardOverlap(
        Math.max(0, containerBottom - keyboardTop) + KEYBOARD_CLEARANCE,
      );
    });
  }, []);

  useEffect(() => {
    const handleKeyboardFrame = (event: KeyboardEvent) => {
      keyboardTopRef.current = event.endCoordinates.screenY;
      updateKeyboardOverlap();
    };

    const showSubscription = Keyboard.addListener(
      "keyboardDidShow",
      handleKeyboardFrame,
    );

    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTopRef.current = null;
      setKeyboardOverlap(0);
    });

    // iOS can change the keyboard frame before its final show event.
    const frameSubscription =
      Platform.OS === "ios"
        ? Keyboard.addListener("keyboardWillChangeFrame", handleKeyboardFrame)
        : undefined;

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      frameSubscription?.remove();
    };
  }, [updateKeyboardOverlap]);

  const closeModal = () => {
    Keyboard.dismiss();
    router.back();
  };

  return (
    <View
      ref={containerRef}
      collapsable={false}
      className="flex-1"
      onLayout={updateKeyboardOverlap}
      style={{
        backgroundColor: BACKDROP_COLOR,
        paddingBottom: keyboardOverlap,
      }}
    >
      <Pressable
        className="absolute inset-0"
        accessibilityRole="button"
        accessibilityLabel="Close add transaction"
        onPress={closeModal}
      />

      <View
        className="flex-1 justify-end"
        onLayout={(event) => {
          setAvailableHeight(event.nativeEvent.layout.height);
        }}
      >
        <AddTransactionSheet
          availableHeight={availableHeight}
          onClose={closeModal}
        />
      </View>
    </View>
  );
}
