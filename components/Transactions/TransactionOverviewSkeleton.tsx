// Lightweight entry placeholder; currently used only by Expense.
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface TransactionOverviewSkeletonProps {
  title: string;
  onBack: () => void;
}

function SkeletonBlock({ className }: { className: string }) {
  return <View className={`rounded-md bg-inputFieldBorder ${className}`} />;
}

export default function TransactionOverviewSkeleton({
  title,
  onBack,
}: TransactionOverviewSkeletonProps) {
  const { bottom } = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }

    opacity.value = withRepeat(
      withTiming(1, {
        duration: 800,
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );

    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View className="flex-1 bg-white">
      <IncomePageHeader title={title} titleSize="base" onBack={onBack} />

      <Animated.View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Loading ${title}`}
        accessibilityState={{ busy: true }}
        className="flex-1 overflow-hidden px-5 pt-4"
        style={[pulseStyle, { paddingBottom: bottom + 104 }]}
      >
        {/* Heading and overview actions. */}
        <View className="mb-3 gap-2">
          <View className="flex-row items-center gap-3">
            <SkeletonBlock className="h-5 w-40" />
            <View className="flex-1" />
            <SkeletonBlock className="h-8 w-8" />
            <SkeletonBlock className="h-8 w-8" />
          </View>
          <SkeletonBlock className="h-3 w-28" />
        </View>

        {/* Balance, metrics and top-category panel. */}
        <View className="gap-2 rounded-xl bg-inputField p-2">
          <SkeletonBlock className="h-11 w-full" />

          <View className="flex-row gap-2">
            {[0, 1].map((item) => (
              <View key={item} className="flex-1 gap-3 rounded-lg bg-white p-3">
                <SkeletonBlock className="h-4 w-16" />
                <SkeletonBlock className="h-5 w-20" />
              </View>
            ))}
          </View>

          <View className="gap-4 rounded-lg bg-white p-3">
            <SkeletonBlock className="h-4 w-36" />
            <View className="flex-row items-center gap-3 py-3">
              <SkeletonBlock className="h-10 w-10 rounded-full" />
              <View className="flex-1 gap-2">
                <SkeletonBlock className="h-3 w-28" />
                <SkeletonBlock className="h-3 w-16" />
              </View>
              <SkeletonBlock className="h-4 w-14" />
            </View>
          </View>
        </View>

        {/* Upcoming reminder and log placeholders. */}
        <View className="mt-5 gap-3">
          <SkeletonBlock className="h-4 w-28" />
          <SkeletonBlock className="h-20 w-full rounded-lg" />
        </View>

        <View className="mt-5 gap-3">
          <SkeletonBlock className="h-4 w-24" />
          <SkeletonBlock className="h-11 w-full" />
          <SkeletonBlock className="h-16 w-full rounded-lg" />
          <SkeletonBlock className="h-16 w-full rounded-lg" />
        </View>
      </Animated.View>
    </View>
  );
}
