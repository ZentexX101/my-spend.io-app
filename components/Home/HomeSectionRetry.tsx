// Compact transparent retry artwork shared by Home sections; retries stay local.
import ScalePressable from "@/components/ui/ScalePressable";
import { Image } from "expo-image";
import { View } from "react-native";

export default function HomeSectionRetry({
  label,
  onRetry,
}: {
  label: string;
  onRetry: () => void;
}) {
  return (
    <View className="min-h-[80px] items-center justify-center">
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Double tap to try loading this section again"
        onPress={onRetry}
        className="h-16 w-16 items-center justify-center"
      >
        <Image
          source={require("@/assets/illustrations/section-load-error-192.png")}
          contentFit="contain"
          accessible={false}
          style={{ width: 56, height: 56 }}
        />
      </ScalePressable>
    </View>
  );
}
