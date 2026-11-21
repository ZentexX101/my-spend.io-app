import HomeRefreshDots from "./HomeRefreshDots";
import NotificationBell from "@/components/Notification/NotificationBell";
// Displays the Home balance header and opens Settings from the avatar.
// Reuses UserAvatar so photo loading and initial fallback stay consistent.
import HomeHeaderPattern from "@/assets/icons/home/home-header-pattern.svg";
import UserAvatar from "@/components/Profile/UserAvatar";
import Logo from "@/components/ui/Logo";
import LoadingDots from "@/components/ui/LoadingDots";
import ScalePressable from "@/components/ui/ScalePressable";
import type { User } from "@/types/User";
import Feather from "@expo/vector-icons/Feather";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { Text, View } from "react-native";

interface HomeHeaderProps {
  user: User | null;
  balance: string;
  balanceLoading?: boolean;
  dateRange: string;
}

export default function HomeHeader({
  user,
  balance,
  balanceLoading = false,
  dateRange,
}: HomeHeaderProps) {
  const router = useRouter();
  const openingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      openingRef.current = false;
    }, []),
  );
  // Open Settings once per tap sequence; reset the guard when Home regains focus.
  const openSettings = () => {
    if (openingRef.current) return;
    openingRef.current = true;
    router.push("/settings");
  };

  return (
    <View className="overflow-hidden bg-[#003023] px-4 pb-16 pt-3">
      <View
        pointerEvents="none"
        className="absolute -right-40 -top-40 opacity-80"
      >
        <HomeHeaderPattern />
      </View>

      <View className="z-10 flex-row items-center justify-between">
        <Logo variant="home" logoWidth={110} logoHeight={26} />

        <View className="flex-row items-center gap-1">
          <NotificationBell light />
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Open account settings"
            onPress={openSettings}
            className="h-11 w-11 items-center justify-center rounded-full web:cursor-pointer"
          >
            <UserAvatar user={user} size={32} />
          </ScalePressable>
        </View>
      </View>

      <View className="z-10 mt-7">
        <View className="flex-row items-center gap-2">
          <Text className="font-PlusJakartaSans-Regular text-xs text-white">
            Balance
          </Text>
          <HomeRefreshDots
            source="homeStats"
            label="Refreshing Home totals"
            color="white"
            height={16}
          />
        </View>

        {balanceLoading ? (
          <View className="mt-1">
            <LoadingDots label="Loading balance" color="white" height={44} />
          </View>
        ) : (
          <Text className="mt-1 font-PlusJakartaSans-Bold-700 text-4xl text-white">
            {balance}
          </Text>
        )}

        <View className="mt-1 flex-row items-center">
          <Feather name="calendar" size={16} color="white" />

          {balanceLoading ? (
            <View className="ml-1">
              <LoadingDots
                label="Loading date range"
                color="white"
                height={16}
              />
            </View>
          ) : (
            <Text className="ml-1 font-PlusJakartaSans-Regular text-[10px] text-white">
              {dateRange}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
