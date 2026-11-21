// Positions the Income filter below its toolbar using measured scroll space.
import type { IncomeEntry } from "@/types/Income";
import {
  INCOME_FILTER_EDGE_GAP,
  INCOME_FILTER_PANEL_GAP,
  INCOME_FILTER_PANEL_HEIGHT,
} from "@/utils/constants/income";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  SectionList,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { getIncomeFilterExtraSpace } from "@/utils/income";

type Phase = "idle" | "keyboard" | "measuring" | "space" | "scroll" | "open";

export default function useIncomeFilterPosition<T = IncomeEntry, S = unknown>(
  bottomClearance: number,
) {
  const rootRef = useRef<View>(null);
  const toolbarRef = useRef<View>(null);
  const listRef = useRef<SectionList<T, S>>(null);

  const phaseRef = useRef<Phase>("idle");
  const generationRef = useRef(0);
  const offsetRef = useRef(0);
  const contentHeightRef = useRef(0);
  const listHeightRef = useRef(0);
  const targetOffsetRef = useRef(0);
  const reduceMotion = useReducedMotion();

  const [anchor, setAnchor] = useState<LayoutRectangle | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [extraBottomSpace, setExtraBottomSpace] = useState(0);
  const [isOpening, setIsOpening] = useState(false);
  const close = useCallback(() => {
    // Cancel any measurements still waiting for native callbacks.
    generationRef.current += 1;
    phaseRef.current = "idle";
    setAnchor(null);
    setExtraBottomSpace(0);
    setIsOpening(false);
  }, []);

  const measureToolbar = useCallback(
    (callback: (rect: LayoutRectangle, rootHeight: number) => void) => {
      const root = rootRef.current;
      const toolbar = toolbarRef.current;
      const generation = generationRef.current;

      if (!root || !toolbar) {
        close();
        return;
      }

      root.measureInWindow((rootX, rootY, width, height) => {
        toolbar.measureInWindow((x, y, toolbarWidth, toolbarHeight) => {
          if (generation !== generationRef.current) return;

          setViewport({ width, height });
          callback(
            {
              x: x - rootX,
              y: y - rootY,
              width: toolbarWidth,
              height: toolbarHeight,
            },
            height,
          );
        });
      });
    },
    [close],
  );

  const finishOpening = useCallback(() => {
    phaseRef.current = "measuring";

    // Read the actual position after scrolling, not an estimated position.
    measureToolbar((rect) => {
      phaseRef.current = "open";
      setAnchor(rect);
      setIsOpening(false);
    });
  }, [measureToolbar]);

  const startScroll = useCallback(() => {
    const responder = listRef.current?.getScrollResponder();

    if (!responder) {
      close();
      return;
    }

    phaseRef.current = "scroll";
    responder.scrollTo({
      y: targetOffsetRef.current,
      animated: !reduceMotion,
    });
  }, [close, reduceMotion]);

  const prepare = useCallback(() => {
    phaseRef.current = "measuring";

    measureToolbar((rect, rootHeight) => {
      const bottomLimit = rootHeight - bottomClearance - INCOME_FILTER_EDGE_GAP;

      const listTop = rootHeight - listHeightRef.current;
      const highestPanelTop = listTop + rect.height + INCOME_FILTER_PANEL_GAP;

      // On short screens, allow the panel body to scroll.
      const preferredHeight = Math.min(
        INCOME_FILTER_PANEL_HEIGHT,
        Math.max(0, bottomLimit - highestPanelTop),
      );

      const missingSpace = Math.max(
        0,
        rect.y +
          rect.height +
          INCOME_FILTER_PANEL_GAP +
          preferredHeight -
          bottomLimit,
      );

      if (missingSpace <= 2) {
        phaseRef.current = "open";
        setAnchor(rect);
        setIsOpening(false);
        return;
      }

      targetOffsetRef.current = offsetRef.current + missingSpace;

      // Short filtered lists must first fill the viewport before they
      // can provide the extra scrolling needed below the toolbar.
      const requiredExtra = getIncomeFilterExtraSpace(
        listHeightRef.current,
        contentHeightRef.current,
        targetOffsetRef.current,
      );

      if (requiredExtra > 0) {
        phaseRef.current = "space";
        // Rounding allowance prevents fractional-pixel scroll clamping.
        setExtraBottomSpace(requiredExtra + 2);
      } else {
        startScroll();
      }
    });
  }, [bottomClearance, measureToolbar, startScroll]);

  const open = useCallback(() => {
    if (phaseRef.current !== "idle") return;

    generationRef.current += 1;
    setIsOpening(true);

    if (Keyboard.isVisible()) {
      phaseRef.current = "keyboard";
      Keyboard.dismiss();
    } else {
      prepare();
    }
  }, [prepare]);

  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidHide", () => {
      if (phaseRef.current === "keyboard") prepare();
    });

    return () => subscription.remove();
  }, [prepare]);

  useEffect(() => {
    if (!isOpening) return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        close();
        return true;
      },
    );

    return () => subscription.remove();
  }, [isOpening, close]);

  // Leaving this screen cancels pending work and removes temporary space.
  useFocusEffect(useCallback(() => () => close(), [close]));

  const onRootLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setViewport({ width, height });
  };

  // Filtering or removing temporary footer space can shorten the list.
  // Never retain an offset beyond its current scrollable range.
  const clampStoredOffset = () => {
    const maximumOffset = Math.max(
      0,
      contentHeightRef.current - listHeightRef.current,
    );

    offsetRef.current = Math.min(Math.max(0, offsetRef.current), maximumOffset);
  };

  const onListLayout = (event: LayoutChangeEvent) => {
    listHeightRef.current = event.nativeEvent.layout.height;
    clampStoredOffset();
  };

  const onContentSizeChange = (_width: number, height: number) => {
    contentHeightRef.current = height;
    clampStoredOffset();

    // Start only after native layout provides the requested scroll space.
    if (
      phaseRef.current === "space" &&
      Math.max(0, height - listHeightRef.current) >= targetOffsetRef.current - 1
    ) {
      startScroll();
    }
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;

    contentHeightRef.current = contentSize.height;
    listHeightRef.current = layoutMeasurement.height;
    offsetRef.current = contentOffset.y;
    clampStoredOffset();

    if (
      phaseRef.current === "scroll" &&
      Math.abs(offsetRef.current - targetOffsetRef.current) <= 2
    ) {
      finishOpening();
    }
  };

  const onScrollEnd = () => {
    if (phaseRef.current === "scroll") finishOpening();
  };

  return {
    rootRef,
    toolbarRef,
    listRef,
    anchor,
    viewport,
    extraBottomSpace,
    isOpening,
    open,
    close,
    onRootLayout,
    onListLayout,
    onContentSizeChange,
    onScroll,
    onScrollEnd,
    // Page replacement returns to the existing Log toolbar, without resetting Overview.
    scrollToToolbar: () =>
      measureToolbar((rect) => {
        listRef.current?.getScrollResponder()?.scrollTo({
          y: Math.max(0, offsetRef.current + rect.y),
          animated: false,
        });
      }),
  };
}
