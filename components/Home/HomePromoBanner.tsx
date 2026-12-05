// Promo API and native image readiness share a skeleton; retries remain local.
import { getPromos } from "@/api/apis/homeContentService";
import LoadingPulse from "@/components/ui/LoadingPulse";
import { useAppActive } from "@/hooks/useAppActive";
import { useIsFocused } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
} from "react-native-reanimated";
import HomeSectionRetry from "./HomeSectionRetry";

export const HomePromoBanner = () => {
  const focused = useIsFocused(),
    active = useAppActive(),
    reduced = useReducedMotion();
  const window = useWindowDimensions();
  const query = useQuery({
    queryKey: ["promos", "mobile"],
    queryFn: ({ signal }) => getPromos(signal),
    enabled: focused && active,
    staleTime: 300000,
    retry: 1,
  });
  const slides = query.data || [];
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || Math.max(1, window.width - 40);
  const [index, setIndex] = useState(0),
    [touching, setTouching] = useState(false);
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const [images, setImages] = useState<Record<string, "ready" | "error">>({});
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const ref = useRef<ScrollView>(null),
    position = useRef(0);
  const signature = JSON.stringify(slides.map(({ id, url }) => [id, url]));
  const current = slides[Math.min(index, Math.max(0, slides.length - 1))];
  const imageKey = (url: string) => JSON.stringify([url, attempts[url] || 0]);
  const currentState = current ? images[imageKey(current.url)] : undefined;
  const apiLoading = query.isFetching || (!query.data && !query.isError);
  const failed = !apiLoading && (query.isError || currentState === "error");
  const busy = apiLoading || (!failed && !!current && currentState !== "ready");
  // Preserve learned dimensions through refresh/error. Initial geometry matches
  // the old 86px placeholder at 350px wide; the real image remains uncropped.
  const lastRatio = useRef(350 / 86);
  useEffect(() => {
    if (current && ratios[current.url]) lastRatio.current = ratios[current.url];
  }, [current, ratios]);
  const height =
    width / ((current && ratios[current.url]) || lastRatio.current);
  const sizeStyle = useAnimatedStyle(
    () => ({
      height: withTiming(height, {
        duration: 180,
        reduceMotion: ReduceMotion.System,
      }),
    }),
    [height],
  );
  useEffect(() => {
    setIndex(0);
    position.current = 0;
    ref.current?.scrollTo({ x: 0, animated: false });
  }, [signature, width]);
  useEffect(() => {
    if (
      !focused ||
      !active ||
      reduced ||
      touching ||
      busy ||
      failed ||
      slides.length < 2
    )
      return;
    const timer = setInterval(() => {
      const next = (position.current + 1) % slides.length;
      position.current = next;
      setIndex(next);
      ref.current?.scrollTo({ x: next * width, animated: true });
    }, 2000);
    return () => clearInterval(timer);
  }, [focused, active, reduced, touching, busy, failed, slides.length, width]);
  if (!apiLoading && !query.isError && !slides.length) return null;
  return (
    <Animated.View
      style={sizeStyle}
      onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}
      className="overflow-hidden rounded-lg"
    >
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        style={{ flex: 1 }}
        pointerEvents={busy || failed ? "none" : "auto"}
        accessibilityElementsHidden={busy || failed}
        importantForAccessibility={
          busy || failed ? "no-hide-descendants" : "auto"
        }
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!busy && !failed && slides.length > 1}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={() => setTouching(false)}
        onTouchCancel={() => setTouching(false)}
        onScrollBeginDrag={() => setTouching(true)}
        onMomentumScrollEnd={(event) => {
          setTouching(false);
          const next = Math.min(
            slides.length - 1,
            Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width)),
          );
          position.current = next;
          setIndex(next);
        }}
      >
        {slides.map((slide, i) => {
          const key = imageKey(slide.url);
          return (
            <View key={slide.id + slide.url} style={{ width, height: "100%" }}>
              <Image
                key={key}
                source={{ uri: slide.url }}
                accessibilityLabel={`Promotion ${i + 1}`}
                style={{ width: "100%", height: "100%", borderRadius: 8 }}
                contentFit="contain"
                onLoad={({ source }) => {
                  const ratio = source.width / source.height;
                  if (Number.isFinite(ratio) && ratio > 0)
                    setRatios((previous) =>
                      previous[slide.url] === ratio
                        ? previous
                        : { ...previous, [slide.url]: ratio },
                    );
                }}
                // onLoad can precede native display. The cover stays until onDisplay.
                onDisplay={() =>
                  setImages((previous) => ({ ...previous, [key]: "ready" }))
                }
                onError={() =>
                  setImages((previous) => ({ ...previous, [key]: "error" }))
                }
              />
              {/* An adjacent slide can still be loading during a manual swipe. */}
              {i !== index && images[key] !== "ready" && (
                <LoadingPulse
                  active={false}
                  accessibilityLabel="Loading promotion"
                  className="absolute inset-0 rounded-lg bg-inputField"
                />
              )}
            </View>
          );
        })}
      </ScrollView>
      {busy && (
        <View className="absolute inset-0 bg-white" pointerEvents="none">
          <LoadingPulse
            accessibilityRole="progressbar"
            accessibilityLabel="Loading promotion"
            className="flex-1 rounded-lg bg-inputField"
          />
        </View>
      )}
      {failed && (
        <View className="absolute inset-0 items-center justify-center bg-white">
          <HomeSectionRetry
            label="Retry loading promotion"
            onRetry={() => {
              if (query.isError) {
                void query.refetch();
              } else if (current) {
                // Each retry has its own key: stale callbacks cannot settle a newer attempt.
                setAttempts((previous) => ({
                  ...previous,
                  [current.url]: (previous[current.url] || 0) + 1,
                }));
              }
            }}
          />
        </View>
      )}
    </Animated.View>
  );
};
