// Shares deferred entry, customizable skeletons and loading-time Back handling.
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
  renderSkeleton?: (onBack: () => void) => ReactNode;
  contentOwnsSafeArea?: boolean;
}

export default function TransactionOverviewRoute({
  title,
  children,
  renderSkeleton,
  contentOwnsSafeArea = false,
}: TransactionOverviewRouteProps) {
  const router = useRouter();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const { top, left, right } = useSafeAreaInsets();

  const [contentReady, setContentReady] = useState(false);
  const cancelEntryRef = useRef<(() => void) | null>(null);
  const leavingRef = useRef(false);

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

        if (!active || closing || !navigation.isFocused()) return;

        revealed = true;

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
        // Normal entry uses transitionEnd; this handles a missed event.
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

    const unsubscribeRemove = navigation.addListener(
      "beforeRemove",
      pauseLoading,
    );
    const unsubscribeBlur = navigation.addListener("blur", pauseLoading);
    const unsubscribeFocus = navigation.addListener("focus", resumeLoading);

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

  // Reports owns its loaded safe areas; the wrapper owns skeleton safe areas.
  const applyInsets = !contentReady || !contentOwnsSafeArea;

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: applyInsets ? top : 0,
        paddingLeft: applyInsets ? left : 0,
        paddingRight: applyInsets ? right : 0,
      }}
    >
      {isFocused && <StatusBar style="dark" />}

      {contentReady ? (
        <Animated.View className="flex-1" entering={CONTENT_FADE}>
          {children}
        </Animated.View>
      ) : renderSkeleton ? (
        renderSkeleton(handleSkeletonBack)
      ) : (
        <TransactionOverviewSkeleton
          title={title}
          onBack={handleSkeletonBack}
        />
      )}
    </View>
  );
}
