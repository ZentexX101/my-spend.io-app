import FreeTrialLockIcon from "@/assets/icons/onboarding/freeTrialLock.svg";
import FreeTrialNotificationIcon from "@/assets/icons/onboarding/freeTrialNotification.svg";
import FreeTrialStarIcon from "@/assets/icons/onboarding/freeTrialStar.svg";
import { StatusBar } from "expo-status-bar";
import React, { ReactElement } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SvgProps } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface FreeTrialStepProps {
  onStartTrial: () => void;
  onSeePlans: () => void;
}

interface TrialTimelineItem {
  title: string;
  description: string;
  icon: ReactElement<SvgProps>;
}

const TRIAL_TIMELINE: TrialTimelineItem[] = [
  {
    title: "Today",
    description:
      "Get instant access and explore how My Spend.io can help you take control of your money",
    icon: <FreeTrialLockIcon width={20} height={20} />,
  },
  {
    title: "Day 10",
    description:
      "We'll remind you with a notification that your trial is ending soon",
    icon: <FreeTrialNotificationIcon width={20} height={20} />,
  },
  {
    title: "Day 15",
    description:
      "Your free trial has ended. Choose a plan to continue your experience",
    icon: <FreeTrialStarIcon width={20} height={20} />,
  },
];

const FreeTrialStep = ({ onStartTrial, onSeePlans }: FreeTrialStepProps) => {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="light" />

      {/* Green background behind the trial heading and top card area. */}
      <View className="absolute left-0 right-0 top-0 h-[39%] bg-primaryGreen" />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop: 48,
          paddingHorizontal: 20,
          paddingBottom: Math.max(insets.bottom + 24, 40),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Trial screen heading */}
        <View className="mb-7 px-5">
          <Text className="mb-1 font-PlusJakartaSans-medium-500 text-base text-white">
            {"Let's get started"}
          </Text>

          <Text className="font-PlusJakartaSans-Bold-700 text-[30px] leading-[38px] text-white">
            How your free{"\n"}trial works
          </Text>
        </View>

        {/* Trial timeline card */}
        <View
          className="rounded-2xl bg-white px-6 py-8"
          style={{
            elevation: 6,
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.08,
            shadowRadius: 16,
          }}
        >
          <View className="relative">
            {/* Gray timeline behind all three steps. */}
            <View className="absolute bottom-0 left-0 top-1 w-8 rounded-full bg-[#EEF3F1]" />

            {/* Green completed timeline behind the three icons. */}
            <View className="absolute bottom-12 left-0 top-1 w-8 rounded-full bg-primaryGreen" />

            {TRIAL_TIMELINE.map((item, index) => (
              <View
                key={item.title}
                className={index === TRIAL_TIMELINE.length - 1 ? "" : "mb-7"}
              >
                <View className="flex-row">
                  {/* SVG icon stays above the timeline bar. */}
                  <View className="z-10 h-8 w-8 items-center justify-center">
                    {item.icon}
                  </View>

                  <View className="ml-5 flex-1">
                    <Text className="mb-1 font-PlusJakartaSans-Bold-700 text-base text-primaryBlack">
                      {item.title}
                    </Text>

                    <Text className="font-PlusJakartaSans-Regular text-sm leading-5 text-primaryGray">
                      {item.description}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Footer stays directly below the timeline card. */}
        <View className="mt-6 items-center">
          <Text className="font-PlusJakartaSans-Bold-700 text-sm text-primaryBlack">
            15 Days free, then $9.99/year
          </Text>

          <Text className="mt-1 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray">
            {"That's only $0.5/week, billed\nannually"}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onStartTrial}
          className="mt-6 h-12 items-center justify-center rounded-md bg-primaryGreen"
        >
          <Text className="font-PlusJakartaSans-SemiBold text-sm text-white">
            Start 15-day free trial
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onSeePlans}
          className="mt-3 h-10 items-center justify-center"
        >
          <Text className="font-PlusJakartaSans-Bold-700 text-sm text-primaryBlack">
            See All Plans
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default FreeTrialStep;
