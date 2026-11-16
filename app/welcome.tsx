import CommonButton from "@/components/CommonButton";
import Logo from "@/components/ui/Logo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Image } from "expo-image";
import AppStartup, { useStartupReady } from "@/components/Startup/AppStartup";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useReducedMotion } from "react-native-reanimated";
import {
  Animated,
  type FlatList,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  Text,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ONBOARDING_SLIDES = [
  {
    id: 1,
    image: require("@/assets/onboarding/1st.png"),
    title: "Income Management",
    description:
      "Log your paychecks and earnings. Know how much you make each month.",
  },
  {
    id: 2,
    image: require("@/assets/onboarding/2nd.png"),
    title: "Expense Tracking",
    description: "Add expenses as you spend. See your daily total instantly.",
  },
  {
    id: 3,
    image: require("@/assets/onboarding/3rd.png"),
    title: "Purchase & Warranty Tracking",
    description:
      "Save receipts digitally. Get reminders before warranties expire.",
  },
  {
    id: 4,
    image: require("@/assets/onboarding/4th.png"),
    title: "Subscription Management",
    description: "List all your subscriptions. Get notified before renew.",
  },
];

const WelcomeContent = () => {
  const router = useRouter();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollX = useAnimatedValue(0);
  const flatlistRef =
    useRef<FlatList<(typeof ONBOARDING_SLIDES)[number]>>(null);
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const markStartupReady = useStartupReady();
  const { showError } = useAlertDialog();
  const [loadedImages, setLoadedImages] = useState<Set<number>>(
    () => new Set(),
  );
  const [failedImages, setFailedImages] = useState<Set<number>>(
    () => new Set(),
  );
  const [firstDisplayed, setFirstDisplayed] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const finishPending = useRef(false);
  useEffect(() => {
    if (
      laidOut &&
      firstDisplayed &&
      loadedImages.size === ONBOARDING_SLIDES.length
    )
      markStartupReady();
  }, [laidOut, firstDisplayed, loadedImages, markStartupReady]);
  const markImageLoaded = (id: number) =>
    setLoadedImages((current) => new Set(current).add(id));

  const handleNext = async () => {
    if (finishPending.current) return;
    if (currentIndex < ONBOARDING_SLIDES.length - 1) {
      const next = currentIndex + 1;
      setCurrentIndex(next);
      flatlistRef.current?.scrollToIndex({
        index: next,
        animated: !reduceMotion,
      });
      return;
    }
    finishPending.current = true;
    setFinishing(true);
    try {
      await AsyncStorage.setItem("hasSeenOnboarding", "true");
      router.replace("/sign-in");
    } catch {
      finishPending.current = false;
      setFinishing(false);
      showError(
        "Your welcome progress could not be saved. Please tap Get Started again.",
        "Unable to continue",
      );
    }
  };

  //   render all slide images
  const renderSlides = ({
    item,
  }: {
    item: (typeof ONBOARDING_SLIDES)[number];
  }) => {
    return (
      <View
        style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT }}
        className="items-center justify-center p-0 m-0"
      >
        <Image
          source={item.image}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={0}
          onLoad={() => markImageLoaded(item.id)}
          onDisplay={() => {
            if (item.id === 1) setFirstDisplayed(true);
          }}
          onError={() => {
            setFailedImages((current) => new Set(current).add(item.id));
            markImageLoaded(item.id);
            if (item.id === 1) setFirstDisplayed(true);
          }}
        />
      </View>
    );
  };
  //   when slide images are scrolled
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: false },
  );

  //   when we stay on a slide after scrolling
  const onMomentumScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentIndex(Math.max(0, Math.min(ONBOARDING_SLIDES.length - 1, index)));
  };

  //   pagination dots
  const renderPagination = () => (
    <View className="flex-row justify-center items-center " style={{ gap: 8 }}>
      {ONBOARDING_SLIDES.map((_, index) => {
        const inputRange = [
          (index - 1) * SCREEN_WIDTH,
          index * SCREEN_WIDTH,
          (index + 1) * SCREEN_WIDTH,
        ];
        const dotScale = scrollX.interpolate({
          inputRange,
          outputRange: [1, 1.3, 1],
          extrapolate: "clamp",
        });

        const dotOpacity = scrollX.interpolate({
          inputRange,
          outputRange: [0.3, 1, 0.3],
          extrapolate: "clamp",
        });
        const dotWidth = scrollX.interpolate({
          inputRange,
          outputRange: [12, 24, 12],
          extrapolate: "clamp",
        });
        return (
          <Animated.View
            key={index}
            style={{
              width: dotWidth,
              height: 3,
              borderRadius: 4,
              backgroundColor: "#003023",
              opacity: dotOpacity,
              transform: [{ scale: dotScale }],
            }}
          />
        );
      })}
    </View>
  );

  const isLastSlide = currentIndex === ONBOARDING_SLIDES.length - 1;
  return (
    <View className="flex-1 bg-white" onLayout={() => setLaidOut(true)}>
      {/* Background slides */}
      <Animated.FlatList
        ref={flatlistRef}
        data={ONBOARDING_SLIDES}
        renderItem={renderSlides}
        keyExtractor={(item) => item.id.toString()}
        initialNumToRender={ONBOARDING_SLIDES.length}
        maxToRenderPerBatch={ONBOARDING_SLIDES.length}
        removeClippedSubviews={false}
        scrollEnabled={!finishing}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onMomentumScrollEnd={onMomentumScrollEnd}
        scrollEventThrottle={16}
        className="absolute top-0 bottom-0 left-0 right-0 z-0"
        getItemLayout={(data, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
      />
      {/* overlay ui */}
      <View
        className="flex-1 z-10 justify-between"
        style={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        pointerEvents="box-none"
      >
        {/* header with logo and skip */}
        <View
          className="relative flex-row items-center justify-center  pt-12 pb-2 "
          pointerEvents="box-none"
        >
          <Logo logoWidth={190} logoHeight={45} />
        </View>
        {/* bottom section  */}
        <View className="px-6 pb-8">
          {/* title and description */}
          <View
            className="items-center justify-center mb-6 h-32 relative"
            pointerEvents="none"
          >
            {ONBOARDING_SLIDES.map((item, index) => {
              const inputRange = [
                (index - 1) * SCREEN_WIDTH,
                index * SCREEN_WIDTH,
                (index + 1) * SCREEN_WIDTH,
              ];
              return (
                <Animated.View
                  key={item.id}
                  style={{
                    transform: [
                      {
                        translateX: scrollX.interpolate({
                          inputRange,
                          outputRange: [SCREEN_WIDTH, 0, -SCREEN_WIDTH],
                          extrapolate: "clamp",
                        }),
                      },
                    ],
                    position: "absolute",
                    width: SCREEN_WIDTH,
                    alignItems: "center",
                    paddingHorizontal: 32,
                    marginTop: -32,
                  }}
                >
                  <Text className="font-PlusJakartaSans-medium-500 text-2xl text-gray-900 text-center mb-2">
                    {item.title}
                  </Text>
                  <Text className="text-base font-PlusJakartaSans-Regular text-gray-500 text-center leading-6">
                    {item.description}
                  </Text>
                </Animated.View>
              );
            })}
          </View>
          {/* pagination  */}
          <View className="mb-6">{renderPagination()}</View>
          {/* Next/Get Started Button */}

          {failedImages.has(ONBOARDING_SLIDES[currentIndex].id) && (
            <Text className="mb-2 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray">
              Illustration unavailable. You can still continue.
            </Text>
          )}
          <CommonButton
            onPressFunc={handleNext}
            buttonText={isLastSlide ? "Get Started" : "Next"}
            condition={finishing}
            showLoadingIndicator
          />
        </View>
      </View>
    </View>
  );
};

export default function Welcome() {
  return (
    <AppStartup>
      <WelcomeContent />
    </AppStartup>
  );
}
