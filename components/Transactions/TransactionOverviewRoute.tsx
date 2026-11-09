// Shares skeleton entry, deferred rendering, safe areas and loading-time Back handling.
import TransactionOverviewSkeleton from "@/components/Transactions/TransactionOverviewSkeleton";
import { useIsFocused, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  startTransition,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BackHandler, Platform, View } from "react-native";
import Animated, {
  FadeIn,
  ReduceMotion,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const CONTENT_FADE = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

interface TransactionOverviewRouteProps {
  title: string;
  children: ReactNode;
}

export default function TransactionOverviewRoute({
  title,
  children,
}: TransactionOverviewRouteProps) {
  const router = useRouter();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const { top, left, right } = useSafeAreaInsets();

  const [contentReady, setContentReady] = useState(false);
  const cancelEntryRef = useRef<(() => void) | null>(null);
  const leavingRef = useRef(false);

  // Both skeleton Back controls cancel pending loading before navigating.
  const handleSkeletonBack = useCallback(() => {
    if (leavingRef.current) return;

    leavingRef.current = true;
    cancelEntryRef.current?.();

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/home");
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      leavingRef.current = false;

      // Loaded screens retain their existing Back and overlay behaviour.
      if (Platform.OS !== "android" || contentReady) return;

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          handleSkeletonBack();
          return true;
        },
      );

      return () => subscription.remove();
    }, [contentReady, handleSkeletonBack]),
  );

  useLayoutEffect(() => {
    let active = true;
    let closing = false;
    let revealed = false;
    let frame: number | null = null;
    let fallback: ReturnType<typeof setTimeout> | null = null;

    // Cancel scheduled work without replacing the currently visible content.
    const clearPending = () => {
      if (fallback !== null) {
        clearTimeout(fallback);
        fallback = null;
      }

      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    };

    const revealContent = () => {
      if (
        !active ||
        closing ||
        revealed ||
        frame !== null ||
        !navigation.isFocused()
      ) {
        return;
      }

      clearPending();

      frame = requestAnimationFrame(() => {
        frame = null;

        // Back may begin after the frame was scheduled.
        if (!active || closing || !navigation.isFocused()) return;

        revealed = true;

        // Keep the heavy render lower priority than urgent interactions.
        startTransition(() => {
          setContentReady(true);
        });
      });
    };

    const pauseLoading = () => {
      closing = true;
      clearPending();
    };

    cancelEntryRef.current = pauseLoading;

    const resumeLoading = () => {
      if (!active || revealed || !navigation.isFocused()) return;

      closing = false;
      clearPending();

      if (reduceMotion) {
        revealContent();
      } else {
        // Safety fallback only; normal entry uses transitionEnd.
        fallback = setTimeout(revealContent, 800);
      }
    };

    const unsubscribeStart = navigation.addListener(
      "transitionStart",
      ({ data }) => {
        if (data.closing) pauseLoading();
      },
    );

    const unsubscribeEnd = navigation.addListener(
      "transitionEnd",
      ({ data }) => {
        if (!data.closing) revealContent();
      },
    );

    // Observe navigation without preventing removal.
    const unsubscribeRemove = navigation.addListener(
      "beforeRemove",
      pauseLoading,
    );

    const unsubscribeBlur = navigation.addListener("blur", pauseLoading);
    const unsubscribeFocus = navigation.addListener("focus", resumeLoading);

    // Resume if an interactive iOS Back gesture is cancelled.
    const unsubscribeGesture = navigation.addListener("gestureCancel", () => {
      resumeLoading();
      revealContent();
    });

    resumeLoading();

    return () => {
      active = false;

      if (cancelEntryRef.current === pauseLoading) {
        cancelEntryRef.current = null;
      }

      clearPending();
      unsubscribeStart();
      unsubscribeEnd();
      unsubscribeRemove();
      unsubscribeBlur();
      unsubscribeFocus();
      unsubscribeGesture();
    };
  }, [navigation, reduceMotion]);

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: top,
        paddingLeft: left,
        paddingRight: right,
      }}
    >
      {isFocused && <StatusBar style="dark" />}

      {contentReady ? (
        <Animated.View className="flex-1" entering={CONTENT_FADE}>
          {children}
        </Animated.View>
      ) : (
        <TransactionOverviewSkeleton
          title={title}
          onBack={handleSkeletonBack}
        />
      )}
    </View>
  );
}
