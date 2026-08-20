// resend button functionality and text of otp page
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

interface ResendFooterProps {
  isResending?: boolean;
  onResend: (email: string) => void;
  email: string;
}

const ResendOtpFooter: React.FC<ResendFooterProps> = ({
  isResending = false,
  onResend,
  email,
}) => {
  return (
    <View className="flex-row items-center mb-3 mt-6 justify-center">
      <Text className="text-[13px] text-inputFieldLabel font-PlusJakartaSans-Regular mr-1">
        {`Don't see a code?`}
      </Text>

      <TouchableOpacity onPress={() => onResend(email)} disabled={isResending}>
        <Text className="text-[13px] text-primaryGreen font-PlusJakartaSans-medium-500">
          {isResending ? "Sending..." : "Resend to email"}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default ResendOtpFooter;
