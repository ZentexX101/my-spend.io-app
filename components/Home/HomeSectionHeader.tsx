// Reusable section heading with a secondary See all action on Home.
import { Pressable, Text, View } from "react-native";

interface HomeSectionHeaderProps {
  title: string;
  onSeeAll: () => void;
}

const HomeSectionHeader = ({ title, onSeeAll }: HomeSectionHeaderProps) => {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
        {title}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`See all ${title}`}
        hitSlop={8}
        onPress={onSeeAll}
      >
        <Text className="font-PlusJakartaSans-Regular text-[10px] text-[#454545] underline">
          See all
        </Text>
      </Pressable>
    </View>
  );
};

export default HomeSectionHeader;
