import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

interface ResendVerifyButtonProps {
  isResending: boolean;
  isLoading: boolean;
  unverifiedEmail?: string | null;
  handleResendVerification: () => Promise<void>;
}
const ResendVerifyButton: React.FC<ResendVerifyButtonProps> = ({
  unverifiedEmail,
  isResending,
  handleResendVerification,
  isLoading,
}) => {
  return (
    <View>
      {unverifiedEmail && (
        <TouchableOpacity
          className={`rounded-xl py-4 items-center mb-3 `}
          style={{
            backgroundColor: isResending ? "#ED5252" : "#ED5252",
            opacity: isResending ? 0.6 : 1,
          }}
          onPress={handleResendVerification}
          disabled={isResending || isLoading}
        >
          {isResending ? (
            <View className="flex-row items-center">
              <ActivityIndicator size="small" color="#fff" />
              <Text className="text-white text-base font-PlusJakartaSans-SemiBold ml-2">
                Sending...
              </Text>
            </View>
          ) : (
            <View className="flex-row items-center">
              <Ionicons name="mail-outline" size={20} color="#fff" />
              <Text className="text-white text-base font-PlusJakartaSans-SemiBold ml-2">
                Resend Verification Email
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};
export default ResendVerifyButton;
