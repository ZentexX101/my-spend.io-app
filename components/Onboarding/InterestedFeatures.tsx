import IncomeIcon from "@/assets/icons/onboarding/healthicons_low-income-level-outline.svg";
import WalletIcon from "@/assets/icons/onboarding/hugeicons_wallet-01.svg";
import CardIcon from "@/assets/icons/onboarding/ion_card-outline.svg";
import RocketIcon from "@/assets/icons/onboarding/mingcute_rocket-line.svg";
import BellIcon from "@/assets/icons/onboarding/solar_bell-linear.svg";
import CommonButton from "@/components/CommonButton";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactElement } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SvgProps } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface FeatureOption {
  id: string;
  label: string;
  icon: ReactElement<SvgProps>;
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
    icon: <IncomeIcon width={16} height={16} />,
  },
  {
    id: "expense",
    label: "Expense tracking",
    icon: <WalletIcon width={16} height={16} />,
  },
  {
    id: "loan",
    label: "Loan management",
    icon: <CardIcon width={16} height={16} />,
  },
  {
    id: "subscription",
    label: "Subscription tracker",
    icon: <BellIcon width={16} height={16} />,
  },
  {
    id: "warranty",
    label: "Product warranty tracking",
    icon: <RocketIcon width={16} height={16} />,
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
        <Text className="mb-2 text-center font-PlusJakartaSans-SemiBold text-xl text-primaryBlack">
          {"Which Features Interest You the\n Most?"}
        </Text>

        <Text className="mb-6 text-center font-PlusJakartaSans-Regular text-sm leading-5 text-primaryGray">
          {"Pick your favorites\n we’ll tailor SpendeePlus to fit your needs"}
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
                  className={`flex-1 font-PlusJakartaSans-Regular text-sm ${
                    isSelected ? "text-white" : "text-inputFieldLabel"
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

        {/* Button remains directly below the feature cards. */}
        <View
          style={{
            paddingBottom: Math.max(insets.bottom + 10, 20),
            marginTop: 32,
          }}
        >
          <CommonButton
            onPressFunc={onContinue}
            buttonText="Continue"
            disabledCondition1={selectedFeatures.length === 0}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default InterestedFeatures;
