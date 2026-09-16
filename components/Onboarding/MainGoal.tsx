import CommonButton from "@/components/CommonButton";
import {
  Feather,
  FontAwesome5,
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import React, { ReactElement } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface GoalOption {
  id: string;
  label: string;
  icon: ReactElement<{ color?: string }>;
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
    icon: <MaterialCommunityIcons name="bank-outline" size={16} />,
  },
  {
    id: "subscriptions",
    label: "Track subscriptions and avoid unwanted charges",
    icon: <Feather name="bell" size={16} />,
  },
  {
    id: "loans",
    label: "Manage loans and payments",
    icon: <Ionicons name="card-outline" size={16} />,
  },
  {
    id: "reduce-expenses",
    label: "Reduce unnecessary expenses",
    icon: <Feather name="scissors" size={16} />,
  },
  {
    id: "daily-tracking",
    label: "Track daily expenses and income",
    icon: <FontAwesome5 name="file-invoice-dollar" size={16} />,
  },
  {
    id: "other",
    label: "Other",
    icon: <Feather name="edit-3" size={16} />,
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
        <Text className="mb-2 text-center font-PlusJakartaSans-Bold-700 text-xl text-primaryBlack">
          {"What's your main goal with MySpend?"}
        </Text>

        <Text className="mb-8 text-center font-PlusJakartaSans-Regular text-sm leading-5 text-primaryGray">
          {"Choose one or more goals. We'll personalize your experience."}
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
                  className={`mr-3 h-9 w-9 items-center justify-center rounded-full ${
                    isSelected ? "bg-white" : "bg-primaryGreen"
                  }`}
                >
                  {React.cloneElement(goal.icon, {
                    color: isSelected ? "#00A46B" : "#FFFFFF",
                  })}
                </View>

                <Text
                  className={`flex-1 font-PlusJakartaSans-medium-500 text-sm ${
                    isSelected ? "text-white" : "text-primaryBlack"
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
      </ScrollView>

      <View
        style={{ paddingBottom: Math.max(insets.bottom + 10, 20) }}
        className="pt-4"
      >
        <CommonButton
          onPressFunc={onContinue}
          buttonText="Continue"
          disabledCondition1={selectedGoals.length === 0}
        />
      </View>
    </View>
  );
};

export default MainGoal;
