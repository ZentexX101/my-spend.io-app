// Displays responsive feature cards with immediate, accessible press feedback.
import type { HomeFeature } from "@/types/Home";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

interface HomeFeatureGridProps {
  features: HomeFeature[];
  onFeaturePress: (feature: HomeFeature) => void;
}

interface FeatureCardProps {
  feature: HomeFeature;
  onPress: (feature: HomeFeature) => void;
}

const FEATURES_PER_ROW = 4;

function FeatureCard({ feature, onPress }: FeatureCardProps) {
  const scale = useSharedValue(1);
  const highlight = useSharedValue(0);
  const Icon = feature.icon;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const highlightStyle = useAnimatedStyle(() => ({
    opacity: highlight.value,
  }));

  const animatePress = (pressed: boolean) => {
    // Control the fill directly instead of waiting for the active-style reset.
    highlight.value = pressed ? 1 : 0;

    scale.value = withTiming(pressed ? 0.95 : 1, {
      duration: pressed ? 80 : 140,
      easing: Easing.out(Easing.quad),
      reduceMotion: ReduceMotion.System,
    });
  };

  return (
    <Animated.View style={[{ flex: 1 }, animatedStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${feature.label}`}
        onPressIn={() => animatePress(true)}
        onPressOut={() => animatePress(false)}
        onPress={() => {
          animatePress(false);
          onPress(feature);
        }}
        className="h-[72px] items-center justify-center overflow-hidden rounded-lg border border-inputFieldBorder bg-white px-2 py-3 web:hover:bg-lightPrimaryGreen web:cursor-pointer"
      >
        <Animated.View
          pointerEvents="none"
          className="absolute inset-0 rounded-lg bg-lightPrimaryGreen"
          style={highlightStyle}
        />

        <Icon width={30} height={30} color={feature.iconColor} />

        <Text
          numberOfLines={1}
          className="mt-1 text-center font-PlusJakartaSans-medium-500 text-[12px] text-primaryBlack"
        >
          {feature.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
export default function HomeFeatureGrid({
  features,
  onFeaturePress,
}: HomeFeatureGridProps) {
  const rows = Array.from(
    { length: Math.ceil(features.length / FEATURES_PER_ROW) },
    (_, rowIndex) =>
      features.slice(
        rowIndex * FEATURES_PER_ROW,
        (rowIndex + 1) * FEATURES_PER_ROW,
      ),
  );

  return (
    <View>
      <Text className="mb-2 font-PlusJakartaSans-SemiBold text-[16px] leading-[22px] text-primaryBlack">
        Features
      </Text>

      <View className="gap-y-2.5">
        {rows.map((row, rowIndex) => (
          <View key={`feature-row-${rowIndex}`} className="flex-row gap-2.5">
            {row.map((feature) => (
              <FeatureCard
                key={feature.id}
                feature={feature}
                onPress={onFeaturePress}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}
