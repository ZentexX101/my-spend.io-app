import React, { RefObject } from "react";
import {
  KeyboardTypeOptions,
  ReturnKeyTypeOptions,
  Text,
  TextInput,
  View,
} from "react-native";

interface OnboardingTextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  errorMessage?: string;
  editable?: boolean;
  keyboardType?: KeyboardTypeOptions;
  returnKeyType?: ReturnKeyTypeOptions;
  inputRef?: RefObject<TextInput | null>;
  onSubmitEditing?: () => void;
}

const OnboardingTextField = ({
  label,
  value,
  onChangeText,
  placeholder,
  errorMessage,
  editable = true,
  keyboardType = "default",
  returnKeyType = "next",
  inputRef,
  onSubmitEditing,
}: OnboardingTextFieldProps) => {
  const hasError = Boolean(errorMessage);

  return (
    <View className="mb-3">
      <Text
        className={`mb-2 font-PlusJakartaSans-medium-500 text-sm ${
          hasError ? "text-red-500" : "text-inputFieldLabel"
        }`}
      >
        {label}
      </Text>

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        editable={editable}
        keyboardType={keyboardType}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        className={`h-14 rounded-lg border bg-inputField p-3 font-PlusJakartaSans-medium-500 text-sm text-primaryGray ${
          hasError ? "border-red-500" : "border-inputFieldBorder"
        }`}
      />

      {hasError && (
        <Text className="mt-1 font-PlusJakartaSans-Regular text-xs text-red-500">
          {errorMessage}
        </Text>
      )}
    </View>
  );
};

export default OnboardingTextField;
