import CommonButton from "@/components/CommonButton";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactElement } from "react";
import { SvgProps } from "react-native-svg";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FinanceIcon from "@/assets/icons/onboarding/carbon_finance.svg";
import BellIcon from "@/assets/icons/onboarding/solar_bell-linear.svg";
import CardIcon from "@/assets/icons/onboarding/ion_card-outline.svg";
import CutIcon from "@/assets/icons/onboarding/tabler_cut.svg";
import NoteIcon from "@/assets/icons/onboarding/hugeicons_note.svg";
import PenIcon from "@/assets/icons/onboarding/lucide_pen-line.svg";

interface GoalOption {
  id: string;
  label: string;
  icon: ReactElement<SvgProps>;
}

interface MainGoalProps {
  selectedGoals: string[];
  onSelectedGoalsChange: (goals: string[]) => void;
  onContinue: () => void;
}

const GOALS: GoalOption[] = [
  {
    id: "all-finances",
    label: "View all my finances in one place",
    icon: <FinanceIcon width={16} height={16} />,
  },
  {
    id: "subscriptions",
    label: "Track subscriptions and avoid unwanted charges",
    icon: <BellIcon width={16} height={16} />,
  },
  {
    id: "loans",
    label: "Manage loans and payments",
    icon: <CardIcon width={16} height={16} />,
  },
  {
    id: "reduce-expenses",
    label: "Reduce unnecessary expenses",
    icon: <CutIcon width={16} height={16} />,
  },
  {
    id: "daily-tracking",
    label: "Track daily expenses & Income",
    icon: <NoteIcon width={16} height={16} />,
  },
  {
    id: "other",
    label: "Other",
    icon: <PenIcon width={16} height={16} />,
  },
];

const MainGoal = ({
  selectedGoals,
  onSelectedGoalsChange,
  onContinue,
}: MainGoalProps) => {
  const insets = useSafeAreaInsets();

  const handleGoalPress = (goalLabel: string) => {
    const isAlreadySelected = selectedGoals.includes(goalLabel);

    if (isAlreadySelected) {
      onSelectedGoalsChange(selectedGoals.filter((goal) => goal !== goalLabel));
      return;
    }

    onSelectedGoalsChange([...selectedGoals, goalLabel]);
  };

  return (
    <View className="flex-1">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <Text className="mb-2 text-center font-PlusJakartaSans-SemiBold text-xl text-primaryBlack ">
          {"What's Your Main Goal With\nMy Spend.io?"}
        </Text>

        <Text className="mb-6 text-center font-PlusJakartaSans-Regular text-sm leading-5 text-primaryGray">
          {
            "Tell us what you’re aiming for we’ll show you the\ntools to get there"
          }
        </Text>

        <View className="gap-3">
          {GOALS.map((goal) => {
            const isSelected = selectedGoals.includes(goal.label);

            return (
              <TouchableOpacity
                key={goal.id}
                activeOpacity={0.8}
                onPress={() => handleGoalPress(goal.label)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                className={`flex-row items-center rounded-xl border px-4 py-4 ${
                  isSelected
                    ? "border-primaryGreen bg-primaryGreen"
                    : "border-inputFieldBorder bg-inputField"
                }`}
              >
                <View
                  className={`mr-3 h-9 w-9 items-center justify-center rounded-full  ${
                    isSelected ? "bg-white" : "bg-primaryGreen"
                  }`}
                >
                  {React.cloneElement(goal.icon, {
                    color: isSelected ? "#00A46B" : "#FFFFFF",
                  })}
                </View>

                <Text
                  className={`flex-1 font-PlusJakartaSans-Regular text-sm ${
                    isSelected ? "text-white" : "text-inputFieldLabel"
                  }`}
                >
                  {goal.label}
                </Text>

                {isSelected && (
                  <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
        <View
          style={{
            paddingBottom: Math.max(insets.bottom + 10, 20),
            marginTop: 32,
          }}
        >
          <CommonButton
            onPressFunc={onContinue}
            buttonText="Continue"
            disabledCondition1={selectedGoals.length === 0}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default MainGoal;
