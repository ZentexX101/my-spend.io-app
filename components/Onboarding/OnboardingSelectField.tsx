import Ionicons from "@expo/vector-icons/Ionicons";
import React, { forwardRef } from "react";
import { Text, TouchableOpacity, View } from "react-native";

interface OnboardingSelectFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  errorMessage?: string;
  disabled?: boolean;
}

const OnboardingSelectField = forwardRef<
  React.ComponentRef<typeof View>,
  OnboardingSelectFieldProps
>(
  (
    { label, value, placeholder, onPress, errorMessage, disabled = false },
    ref,
  ) => {
    const hasError = Boolean(errorMessage);
    const displayText = value || placeholder;

    return (
      <View className="mb-4">
        {/* Only label + input are measured for dropdown position. */}
        <View ref={ref} collapsable={false}>
          <Text
            className={`mb-2 font-PlusJakartaSans-medium-500 text-sm ${
              hasError ? "text-red-500" : "text-inputFieldLabel"
            }`}
          >
            {label}
          </Text>

          <TouchableOpacity
            activeOpacity={0.8}
            disabled={disabled}
            onPress={onPress}
            className={`h-14 flex-row items-center justify-between rounded-lg border bg-inputField p-3 ${
              hasError ? "border-red-500" : "border-inputFieldBorder"
            } ${disabled ? "opacity-50" : ""}`}
          >
            <Text
              className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray"
              numberOfLines={1}
            >
              {displayText}
            </Text>

            <Ionicons name="chevron-down" size={16} color="#545454" />
          </TouchableOpacity>
        </View>

        {/* Error is intentionally outside the measured View. */}
        {hasError && (
          <Text className="mt-1 font-PlusJakartaSans-Regular text-xs text-red-500">
            {errorMessage}
          </Text>
        )}
      </View>
    );
  },
);

OnboardingSelectField.displayName = "OnboardingSelectField";

export default OnboardingSelectField;
