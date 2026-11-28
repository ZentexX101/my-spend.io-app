import React from "react";
import {
  ActivityIndicator,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";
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
  variant?: "primary" | "secondary" | "destructive";
  leadingIcon?: React.ReactNode;
  minHeight?: number;
  textStyle?: StyleProp<TextStyle>;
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
  variant = "primary",
  leadingIcon,
  minHeight,
  textStyle,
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
      <ScalePressable
        accessibilityRole="button"
        accessibilityState={{
          disabled: Boolean(isDisabled),
          busy: Boolean(condition && showLoadingIndicator),
        }}
        onPress={onPressFunc}
        disabled={isDisabled}
        style={minHeight === undefined ? undefined : { minHeight }}
        className={`min-h-11 flex-row gap-2 items-center justify-center web:cursor-pointer ${
          variant === "secondary"
            ? "border border-inputFieldBorder bg-white"
            : variant === "destructive"
              ? "bg-destructive"
              : "bg-primaryGreen"
        } ${
          size === "compact"
            ? "min-h-11 rounded-md px-2 py-2"
            : "rounded-xl py-4"
        } ${isDisabled ? "opacity-50" : "opacity-100"}`}
      >
        {!(condition && showLoadingIndicator) && leadingIcon}
        {typeof content === "string" ? (
          <Text
            style={textStyle}
            className={`${variant === "secondary" ? "text-primaryBlack" : "text-white"} ${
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
      </ScalePressable>
    </View>
  );
};

export default CommonButton;
