import Logo from "@/components/ui/Logo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Animated,
  Image,
  Text,
  TouchableOpacity,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ONBOARING_SLIDES = [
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
    description: "Add expenses as you spend. See your daily total instantly..",
  },
  {
    id: 3,
    image: require("@/assets/onboarding/3rd.png"),
    title: "Purchase & Warranty Tracking Management",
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

const Welcome = () => {
  const router = useRouter();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollX = useAnimatedValue(0);
  const flatlistRef = useRef<any>(null);

  const handleNext = async () => {
    if (currentIndex < ONBOARING_SLIDES.length - 1) {
      flatlistRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      // Last slide - mark onboarding as seen and go to sign-in
      await AsyncStorage.setItem("hasSeenOnboarding", "true");
      router.replace("/sign-in");
    }
  };

  //   render all slide images
  const renderSlides = ({ item, index }) => {
    return (
      <View
        style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT }}
        className="items-center justify-center p-0 m-0"
      >
        <Image
          source={item.image}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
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
  const onMomentumScrollEnd = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentIndex(index);
  };

  //   pagination dots
  const renderPagination = () => (
    <View className="flex-row justify-center items-center " style={{ gap: 8 }}>
      {ONBOARING_SLIDES.map((_, index) => {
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

  const isLastSlide = currentIndex === ONBOARING_SLIDES.length - 1;
  return (
    <View className="flex-1 bg-white">
      {/* Background slides */}
      <Animated.FlatList
        ref={flatlistRef}
        data={ONBOARING_SLIDES}
        renderItem={renderSlides}
        keyExtractor={(item) => item.id.toString()}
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
      <SafeAreaView
        className="flex-1 z-10 justify-between"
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
            {ONBOARING_SLIDES.map((item, index) => {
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
                  <Text className="font-HelveticaNeue-Bold text-2xl text-gray-900 text-center mb-2">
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
          <TouchableOpacity
            onPress={handleNext}
            className="bg-primaryGreen rounded-xl py-4 items-center"
            activeOpacity={0.8}
          >
            <Text className="text-white text-lg font-PlusJakartaSans-SemiBold">
              {isLastSlide ? "Get Started" : "Next"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
};

export default Welcome;
