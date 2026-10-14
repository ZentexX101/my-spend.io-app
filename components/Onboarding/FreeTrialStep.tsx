import FreeTrialLockIcon from "@/assets/icons/onboarding/freeTrialLock.svg";
import FreeTrialNotificationIcon from "@/assets/icons/onboarding/freeTrialNotification.svg";
import FreeTrialStarIcon from "@/assets/icons/onboarding/freeTrialStar.svg";
import { StatusBar } from "expo-status-bar";
import React, { ReactElement, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SvgProps } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CommonButton from "../CommonButton";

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

  // Keeps the green timeline rail aligned with the third icon.
  const [greenRailHeight, setGreenRailHeight] = useState(0);

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="light" />

      {/* header background */}
      <View className="absolute inset-x-0 top-0 h-[320px] bg-primaryGreen" />

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 80,
          paddingHorizontal: 20,
          paddingBottom: Math.max(insets.bottom + 24, 40),
        }}
      >
        <View className="w-full self-center max-w-[420px]">
          {/* Header content starts 40px from both sides*/}
          <View className="mb-8 px-5">
            <Text className="mb-1 font-PlusJakartaSans-medium-500 text-base text-lightPrimaryGreen">
              {"Let's get started"}
            </Text>

            <Text className="font-PlusJakartaSans-Bold-700 text-[30px] leading-[35px] text-white">
              How your free{"\n"}trial works
            </Text>
          </View>

          {/* Timeline card */}
          <View
            className="rounded-2xl bg-white px-6 py-8"
            style={{
              elevation: 6,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.08,
              shadowRadius: 16,
            }}
          >
            <View className="relative">
              {/* Gray rail automatically matches content height. */}
              <View className="absolute bottom-0 left-0 top-0 w-6 rounded-full bg-inputField" />

              {/* Green rail ends below the third icon. */}
              {greenRailHeight > 0 && (
                <View
                  className="absolute left-0 top-0 w-6 rounded-full bg-primaryGreen"
                  style={{ height: greenRailHeight }}
                />
              )}

              {TRIAL_TIMELINE.map((item, index) => (
                <View
                  key={item.title}
                  className={index === TRIAL_TIMELINE.length - 1 ? "" : "mb-6"}
                  onLayout={
                    index === TRIAL_TIMELINE.length - 1
                      ? (event) => {
                          const { y } = event.nativeEvent.layout;

                          // Ends green after the third icon, leaving the gray rail visible below.
                          setGreenRailHeight(y + 32);
                        }
                      : undefined
                  }
                >
                  <View className="flex-row">
                    {/* All timeline icons */}
                    <View className="z-10 h-8 w-6 items-center justify-center">
                      {item.icon}
                    </View>

                    <View className="ml-3 flex-1">
                      <Text className="mb-1 font-PlusJakartaSans-Bold-700 text-lg text-primaryBlack">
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

          {/* Trial price */}
          <View className="mt-6 items-center px-3">
            <Text className="font-PlusJakartaSans-SemiBold text-[15px] text-primaryBlack">
              15 Days free, then $9.99/year
            </Text>

            <Text className="mt-1 text-center font-PlusJakartaSans-Regular text-sm leading-[17px] text-primaryGray">
              {"That's only $0.5/week, billed\nannually"}
            </Text>
          </View>

          <View className="mt-7">
            <CommonButton
              onPressFunc={onStartTrial}
              buttonText="Start 15-day free trial"
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onSeePlans}
            className="mt-3 h-10 items-center justify-center"
          >
            <Text className="font-PlusJakartaSans-SemiBold text-[15px] text-primaryBlack">
              See All Plans
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

export default FreeTrialStep;
