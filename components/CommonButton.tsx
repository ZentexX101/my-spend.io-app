import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
interface CommonButtonProps {
  onPressFunc: () => void;
  buttonText?: string;
  condition?: boolean;
  activeText?: string;
  inactiveText?: string;
  disabledCondition1?: boolean;
  disabledCondition2?: boolean;
  showLoadingIndicator?: boolean;
  size?: "default" | "compact";
}
const CommonButton: React.FC<CommonButtonProps> = ({
  onPressFunc,
  buttonText,
  condition,
  activeText,
  inactiveText,
  showLoadingIndicator = false,
  disabledCondition1,
  disabledCondition2,
  size = "default",
}) => {
  const isDisabled = condition || disabledCondition1 || disabledCondition2;
  const renderContent = () => {
    // API call pending showing spinner
    if (condition && showLoadingIndicator) {
      return <ActivityIndicator size="small" color="#FFFFFF" />;
    }

    //if only button text is needed
    if (buttonText) {
      return buttonText;
    }

    // different button text shown based on condition
    return condition ? activeText : inactiveText;
  };
  const content = renderContent();
  return (
    <View>
      <TouchableOpacity
        onPress={onPressFunc}
        disabled={isDisabled}
        activeOpacity={0.8}
        className={`items-center justify-center bg-primaryGreen ${
          size === "compact"
            ? "min-h-11 rounded-md px-2 py-2"
            : "rounded-xl py-4"
        } ${isDisabled ? "opacity-50" : "opacity-100"}`}
      >
        {typeof content === "string" ? (
          <Text
            className={`text-white ${
              size === "compact"
                ? "font-PlusJakartaSans-medium-500 text-sm"
                : "font-PlusJakartaSans-SemiBold text-lg"
            }`}
          >
            {content}
          </Text>
        ) : (
          content
        )}
      </TouchableOpacity>
    </View>
  );
};

export default CommonButton;
