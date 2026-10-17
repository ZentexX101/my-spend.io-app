// Reusable grid for navigating to the main finance tracking features.
import type { HomeFeature } from "@/types/Home";
import { Pressable, Text, View } from "react-native";

interface HomeFeatureGridProps {
  features: HomeFeature[];
  onFeaturePress: (feature: HomeFeature) => void;
}

const FEATURES_PER_ROW = 4;

const HomeFeatureGrid = ({
  features,
  onFeaturePress,
}: HomeFeatureGridProps) => {
  const rows = Array.from(
    { length: Math.ceil(features.length / FEATURES_PER_ROW) },
    (_, rowIndex) =>
      features.slice(
        rowIndex * FEATURES_PER_ROW,
        rowIndex * FEATURES_PER_ROW + FEATURES_PER_ROW,
      ),
  );

  return (
    <View>
      <Text className="mb-2 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
        Features
      </Text>

      <View className="gap-y-2.5">
        {rows.map((row, rowIndex) => (
          <View key={`feature-row-${rowIndex}`} className="flex-row gap-2.5">
            {row.map((feature) => {
              const Icon = feature.icon;

              return (
                <Pressable
                  key={feature.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${feature.label}`}
                  onPress={() => onFeaturePress(feature)}
                  className="h-[72px] flex-1 items-center justify-center rounded-lg border border-inputFieldBorder bg-white px-2 py-3"
                >
                  <Icon width={30} height={30} />

                  <Text
                    numberOfLines={1}
                    className="mt-1 text-center font-PlusJakartaSans-medium-500 text-[10px] text-primaryBlack"
                  >
                    {feature.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

export default HomeFeatureGrid;
