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
        className={`rounded-xl py-4 items-center ${
          isDisabled
            ? "opacity-50 bg-primaryGreen"
            : "opacity-100 bg-primaryGreen"
        }`}
      >
        {typeof content === "string" ? (
          <Text className="text-white text-lg font-PlusJakartaSans-SemiBold">
            {renderContent()}
          </Text>
        ) : (
          renderContent()
        )}
      </TouchableOpacity>
    </View>
  );
};

export default CommonButton;
