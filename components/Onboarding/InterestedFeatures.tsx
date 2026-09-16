import CommonButton from "@/components/CommonButton";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { ReactElement } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface FeatureOption {
  id: string;
  label: string;
  icon: ReactElement<{ color?: string }>;
}

interface InterestedFeaturesProps {
  selectedFeatures: string[];
  onSelectedFeaturesChange: (features: string[]) => void;
  onContinue: () => void;
}

const FEATURES: FeatureOption[] = [
  {
    id: "income",
    label: "Income tracking",
    icon: <MaterialCommunityIcons name="cash-plus" size={16} />,
  },
  {
    id: "expense",
    label: "Expense tracking",
    icon: <Ionicons name="wallet-outline" size={16} />,
  },
  {
    id: "loan",
    label: "Loan management",
    icon: <Ionicons name="card-outline" size={16} />,
  },
  {
    id: "subscription",
    label: "Subscription tracker",
    icon: <Feather name="bell" size={16} />,
  },
  {
    id: "warranty",
    label: "Product warranty tracking",
    icon: <Ionicons name="shield-checkmark-outline" size={16} />,
  },
];

const InterestedFeatures = ({
  selectedFeatures,
  onSelectedFeaturesChange,
  onContinue,
}: InterestedFeaturesProps) => {
  const insets = useSafeAreaInsets();

  const handleFeaturePress = (featureLabel: string) => {
    const isAlreadySelected = selectedFeatures.includes(featureLabel);

    if (isAlreadySelected) {
      onSelectedFeaturesChange(
        selectedFeatures.filter((feature) => feature !== featureLabel),
      );
      return;
    }

    onSelectedFeaturesChange([...selectedFeatures, featureLabel]);
  };

  return (
    <View className="flex-1">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <Text className="mb-2 text-center font-PlusJakartaSans-Bold-700 text-xl text-primaryBlack">
          Which features interest you most?
        </Text>

        <Text className="mb-8 text-center font-PlusJakartaSans-Regular text-sm leading-5 text-primaryGray">
          Choose the features you want to use in MySpend.
        </Text>

        <View className="gap-3">
          {FEATURES.map((feature) => {
            const isSelected = selectedFeatures.includes(feature.label);

            return (
              <TouchableOpacity
                key={feature.id}
                activeOpacity={0.8}
                onPress={() => handleFeaturePress(feature.label)}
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
                  {React.cloneElement(feature.icon, {
                    color: isSelected ? "#00A46B" : "#FFFFFF",
                  })}
                </View>

                <Text
                  className={`flex-1 font-PlusJakartaSans-medium-500 text-sm ${
                    isSelected ? "text-white" : "text-primaryBlack"
                  }`}
                >
                  {feature.label}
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
          disabledCondition1={selectedFeatures.length === 0}
        />
      </View>
    </View>
  );
};

export default InterestedFeatures;
