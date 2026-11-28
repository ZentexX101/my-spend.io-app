// Reusable section heading with a secondary See all action on Home.
import { Text, View } from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";

interface HomeSectionHeaderProps {
  title: string;
  onSeeAll: () => void;
  seeAllAccessibilityLabel?: string;
}

const HomeSectionHeader = ({
  title,
  onSeeAll,
  seeAllAccessibilityLabel,
}: HomeSectionHeaderProps) => {
  return (
    <View className="flex-row items-center justify-between gap-[8px]">
      <Text className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-[16px] leading-[22px] text-primaryBlack">
        {title}
      </Text>

      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={seeAllAccessibilityLabel ?? `See all ${title}`}
        hitSlop={8}
        onPress={onSeeAll}
        className="min-h-[44px] min-w-[44px] items-end justify-center"
      >
        <Text className="font-PlusJakartaSans-Regular text-[14px] leading-[22px] text-primaryGray underline">
          See all
        </Text>
      </ScalePressable>
    </View>
  );
};

export default HomeSectionHeader;
