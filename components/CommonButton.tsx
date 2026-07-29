import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
interface CommonButtonProps {
  onPressFunc: () => void;
  buttonText?: string;
  condition?: boolean;
  activeText?: string;
  inactiveText?: string;
  disabledCondition1?: boolean;
  disabledCondition2?: boolean;
}
const CommonButton: React.FC<CommonButtonProps> = ({
  onPressFunc,
  buttonText,
  condition,
  activeText,
  inactiveText,
  disabledCondition1,
  disabledCondition2,
}) => {
  const renderText = () => {
    if (buttonText) return buttonText;
    return condition ? activeText : inactiveText;
  };
  const isDisabled = Boolean(disabledCondition1 || disabledCondition2);
  return (
    <View>
      <TouchableOpacity
        onPress={onPressFunc}
        className={`rounded-xl py-4 items-center ${
          isDisabled ? "opacity-50 bg-gray-400" : "opacity-100 bg-primaryGreen"
        }`}
        activeOpacity={0.8}
        disabled={isDisabled}
      >
        <Text className="text-white text-lg font-PlusJakartaSans-SemiBold">
          {renderText()}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default CommonButton;
