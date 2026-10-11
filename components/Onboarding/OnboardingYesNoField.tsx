import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

interface OnboardingYesNoFieldProps {
  question: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
  errorMessage?: string;
}

const OnboardingYesNoField = ({
  question,
  value,
  onChange,
  errorMessage,
}: OnboardingYesNoFieldProps) => {
  const hasError = Boolean(errorMessage);

  const options = [
    { label: "Yes", value: true },
    { label: "No", value: false },
  ];

  return (
    <View className="mb-4">
      <Text
        className={`mb-2 font-PlusJakartaSans-medium-500 text-sm ${
          hasError ? "text-red-500" : "text-inputFieldLabel"
        }`}
      >
        {question}
      </Text>

      <View className="gap-2">
        {options.map((option) => {
          const isSelected = value === option.value;

          return (
            <TouchableOpacity
              key={option.label}
              activeOpacity={0.8}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              className={`min-h-12 flex-row items-center rounded-lg border px-4 py-3 ${
                hasError ? "border-red-500" : "border-inputFieldBorder"
              } bg-inputField`}
            >
              <View
                className={`mr-3 h-5 w-5 items-center justify-center rounded-full border-2 ${
                  isSelected
                    ? "border-primaryGreen bg-primaryGreen"
                    : "border-primaryGreen bg-white"
                }`}
              >
                {isSelected && (
                  <View className="h-2.5 w-2.5 rounded-full bg-white" />
                )}
              </View>

              <Text className="flex-1 font-PlusJakartaSans-Regular text-sm text-primaryBlack">
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {hasError && (
        <Text className="mt-1 font-PlusJakartaSans-Regular text-xs text-red-500">
          {errorMessage}
        </Text>
      )}
    </View>
  );
};

export default OnboardingYesNoField;
