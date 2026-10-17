// Dashboard header that shows the signed-in user and current balance.
import HomeHeaderPattern from "@/assets/icons/home/home-header-pattern.svg";
import Logo from "@/components/ui/Logo";
import type { User } from "@/types/User";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Text, View } from "react-native";

interface HomeHeaderProps {
  user: User | null;
  balance: string;
  dateRange: string;
}

const HomeHeader = ({ user, balance, dateRange }: HomeHeaderProps) => {
  const firstName = user?.firstName?.trim() || "User";
  const userInitial = firstName.charAt(0).toUpperCase();

  return (
    <View className="overflow-hidden bg-[#003023] px-4 pb-16 pt-3">
      <View
        pointerEvents="none"
        className="absolute -right-40 -top-40 opacity-80"
      >
        <HomeHeaderPattern />
      </View>

      <View className="z-10 flex-row items-center justify-between">
        {/* Home Figma logo size: 110 x 26 */}
        <Logo variant="home" logoWidth={110} logoHeight={26} />

        {user?.picture ? (
          <Image
            source={{ uri: user.picture }}
            contentFit="cover"
            className="h-8 w-8 rounded-full border border-white/30"
          />
        ) : (
          <View className="h-8 w-8 items-center justify-center rounded-full bg-lightPrimaryGreen">
            <Text className="font-PlusJakartaSans-Bold-700 text-xs text-primaryGreen">
              {userInitial}
            </Text>
          </View>
        )}
      </View>

      <View className="z-10 mt-7">
        <Text className="font-PlusJakartaSans-Regular text-xs text-white">
          Balance
        </Text>

        <Text className="mt-1 font-PlusJakartaSans-Bold-700 text-4xl text-white">
          {balance}
        </Text>

        <View className="mt-1 flex-row items-center">
          <Feather name="calendar" size={16} color="white" />

          <Text className="ml-1 font-PlusJakartaSans-Regular text-[10px] text-white">
            {dateRange}
          </Text>
        </View>
      </View>
    </View>
  );
};

export default HomeHeader;
