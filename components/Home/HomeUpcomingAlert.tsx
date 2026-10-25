// Displays the nearest upcoming alert and its remaining countdown.
import UpcomingProductIcon from "@/assets/icons/home/upcoming-product.svg";
import type { HomeUpcomingAlert as HomeUpcomingAlertData } from "@/types/Home";
import { Pressable, Text, View } from "react-native";

interface HomeUpcomingAlertProps {
  alert: HomeUpcomingAlertData;
  onPress: () => void;
  onSeeAll: () => void;
}

export const HomeUpcomingAlert = ({
  alert,
  onPress,
  onSeeAll,
}: HomeUpcomingAlertProps) => {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          Upcoming Alert
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See all upcoming alerts"
          hitSlop={8}
          onPress={onSeeAll}
        >
          <Text className="font-PlusJakartaSans-Regular text-[10px] text-[#454545] underline">
            See all
          </Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Upcoming alert for ${alert.title}`}
        onPress={onPress}
        className="h-[86px] flex-row items-center justify-between rounded-lg border border-[#FFEBBF] bg-[#FFF7EB] px-2 py-3"
      >
        <View className="mr-2 flex-1 flex-row items-center">
          <View className="h-[50px] w-[50px] items-center justify-center rounded-md bg-[#FFEBBF]">
            <UpcomingProductIcon />
          </View>

          <View className="ml-1 flex-1">
            <View className="self-start rounded bg-[#FFE3BC] px-2 py-1">
              <Text className="font-PlusJakartaSans-Regular text-[8px] text-[#AE6600]">
                {alert.category}
              </Text>
            </View>

            <Text
              numberOfLines={1}
              className="mt-1 font-PlusJakartaSans-medium-500 text-xs text-primaryBlack"
            >
              {alert.title}
            </Text>

            <Text
              numberOfLines={1}
              className="mt-1 font-PlusJakartaSans-Regular text-[8px] text-[#888888]"
            >
              Shop Name: {alert.shopName}
            </Text>
          </View>
        </View>

        <View className="w-[98px] flex-row">
          {alert.countdown.map((item, index) => (
            <View
              key={item.label}
              className={`flex-1 items-center rounded border border-inputFieldBorder bg-white px-1 py-1.5 ${
                index < alert.countdown.length - 1 ? "mr-1" : ""
              }`}
            >
              <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryBlack">
                {item.value}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                className="font-PlusJakartaSans-Regular text-[6px] text-[#6D6D6D]"
              >
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </Pressable>
    </View>
  );
};
