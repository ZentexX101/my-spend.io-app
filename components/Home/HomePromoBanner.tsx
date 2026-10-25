// Renders a Home promotional banner from temporary preview data or a future API image.
import MoneyLeftIllustration from "@/assets/icons/home/home-promo-money-left.svg";
import MoneyRightIllustration from "@/assets/icons/home/home-promo-money-right.svg";
import type { HomePromo } from "@/types/Home";
import { Image, Pressable, Text, View } from "react-native";

interface HomePromoBannerProps {
  promo: HomePromo;
  onPress: () => void;
}

export const HomePromoBanner = ({ promo, onPress }: HomePromoBannerProps) => {
  if (promo.imageUrl) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open promotion"
        className="h-[86px] overflow-hidden rounded-lg"
        onPress={onPress}
      >
        <Image
          source={{ uri: promo.imageUrl }}
          className="h-full w-full"
          resizeMode="cover"
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open promotion"
      className="min-h-[86px] justify-center overflow-hidden rounded-lg bg-primaryGreen px-4 py-3"
      onPress={onPress}
    >
      <View
        pointerEvents="none"
        className="absolute"
        style={{
          left: -45,
          top: -38,
          transform: [{ rotate: "-15deg" }],
        }}
      >
        <MoneyLeftIllustration />
      </View>

      <View
        pointerEvents="none"
        className="absolute"
        style={{
          right: -54,
          top: -56,
          transform: [{ rotate: "-15deg" }],
        }}
      >
        <MoneyRightIllustration />
      </View>

      <Text className="z-10 max-w-[58%] font-PlusJakartaSans-SemiBold text-sm leading-5 text-white">
        {promo.title}
      </Text>
    </Pressable>
  );
};
