import LoadingDots from "@/components/ui/LoadingDots";
import LoadingPulse from "@/components/ui/LoadingPulse";
// Mobile server promotion images have no campaign links; autoplay runs only while focused/foreground.
import { getPromos } from "@/api/apis/homeContentService";
import { useAppActive } from "@/hooks/useAppActive";
import { useIsFocused } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import ScalePressable from "@/components/ui/ScalePressable";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Animated, {
  LinearTransition,
  ReduceMotion,
  useReducedMotion,
} from "react-native-reanimated";
const BANNER_LAYOUT = LinearTransition.duration(180).reduceMotion(
  ReduceMotion.System,
);
export const HomePromoBanner = () => {
  const focused = useIsFocused(),
    active = useAppActive(),
    reduced = useReducedMotion();
  const query = useQuery({
    queryKey: ["promos", "mobile"],
    queryFn: ({ signal }) => getPromos(signal),
    enabled: focused && active,
    staleTime: 300000,
    retry: 1,
  });
  const slides = query.data || [];
  const [width, setWidth] = useState(0),
    [index, setIndex] = useState(0),
    [touching, setTouching] = useState(false),
    [failed, setFailed] = useState<Record<string, boolean>>({});
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const selectedRatio = ratios[slides[index]?.url];
  const bannerHeight =
    width > 0 && selectedRatio > 0 ? width / selectedRatio : 86;
  const ref = useRef<ScrollView>(null),
    position = useRef(0);
  const signature = slides.map((s) => s.id).join("|");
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
      slides.length < 2 ||
      !width
    )
      return;
    const timer = setInterval(() => {
      const next = (position.current + 1) % slides.length;
      position.current = next;
      setIndex(next);
      ref.current?.scrollTo({ x: next * width, animated: true });
    }, 2000);
    return () => clearInterval(timer);
  }, [focused, active, reduced, touching, slides.length, width]);
  if (!query.data && !query.isError)
    return (
      <LoadingPulse
        accessibilityLabel="Loading promotion"
        className="h-[86px] rounded-lg bg-inputField"
      />
    );
  if (query.isError && !query.data)
    return (
      <ScalePressable
        accessibilityRole="button"
        onPress={() => void query.refetch()}
        className="min-h-11 justify-center"
      >
        <Text className="text-xs text-primaryGray">
          Could not load promotions. Tap to retry.
        </Text>
      </ScalePressable>
    );
  if (!slides.length) return null;
  return (
    <Animated.View
      layout={BANNER_LAYOUT}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="overflow-hidden rounded-lg"
    >
      {query.isFetching && query.data !== undefined && (
        <View
          pointerEvents="none"
          className="absolute right-2 top-2 z-10 rounded bg-white/90 px-1"
        >
          <LoadingDots label="Refreshing promotions" height={16} />
        </View>
      )}
      {query.isError && (
        <ScalePressable
          accessibilityRole="button"
          onPress={() => void query.refetch()}
          className="min-h-11 justify-center"
        >
          <Text className="text-xs text-primaryGray">
            Could not refresh promotions. Tap to retry.
          </Text>
        </ScalePressable>
      )}
      <ScrollView
        ref={ref}
        style={{ borderRadius: 8, overflow: "hidden" }}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={slides.length > 1}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={() => setTouching(false)}
        onTouchCancel={() => setTouching(false)}
        onScrollBeginDrag={() => setTouching(true)}
        onMomentumScrollEnd={(e) => {
          setTouching(false);
          const next = Math.min(
            slides.length - 1,
            Math.max(
              0,
              Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width)),
            ),
          );
          position.current = next;
          setIndex(next);
        }}
      >
        {slides.map((slide, i) => (
          <View
            key={slide.id}
            style={{
              width: Math.max(1, width),
              height: bannerHeight,
              borderRadius: 8,
              overflow: "hidden",
            }}
          >
            {failed[slide.url] ? (
              <ScalePressable
                accessibilityRole="button"
                onPress={() =>
                  setFailed((current) => ({ ...current, [slide.url]: false }))
                }
                className="h-full justify-center bg-inputField px-3"
              >
                <Text className="text-xs text-primaryGray">
                  Image unavailable. Tap to retry.
                </Text>
              </ScalePressable>
            ) : (
              <Image
                source={{ uri: slide.url }}
                accessibilityLabel={"Promotion " + (i + 1)}
                style={{ width: "100%", height: "100%", borderRadius: 8 }}
                contentFit="contain"
                onLoad={({ source }) => {
                  if (
                    source.width > 0 &&
                    source.height > 0 &&
                    Number.isFinite(source.width / source.height)
                  ) {
                    const ratio = source.width / source.height;
                    setRatios((current) =>
                      current[slide.url] === ratio
                        ? current
                        : { ...current, [slide.url]: ratio },
                    );
                  }
                }}
                onError={() =>
                  setFailed((current) => ({ ...current, [slide.url]: true }))
                }
              />
            )}
          </View>
        ))}
      </ScrollView>
    </Animated.View>
  );
};
