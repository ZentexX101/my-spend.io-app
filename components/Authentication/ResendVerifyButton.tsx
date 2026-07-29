import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { UnverifiedUserData } from "./EmailField";

interface ResendVerifyButtonProps {
  isResending: boolean;
  isLoading: boolean;
  unverifiedUserData: UnverifiedUserData | null;
  handleResendVerification: () => Promise<void>;
}
const ResendVerifyButton: React.FC<ResendVerifyButtonProps> = ({
  unverifiedUserData,
  isResending,
  handleResendVerification,
  isLoading,
}) => {
  return (
    <View>
      {unverifiedUserData && (
        <TouchableOpacity
          className={`rounded-lg py-4 items-center mb-3 ${isResending ? "bg-amber-400" : "bg-amber-500"}`}
          onPress={handleResendVerification}
          disabled={isResending || isLoading}
        >
          {isResending ? (
            <View className="flex-row items-center">
              <ActivityIndicator size="small" color="#fff" />
              <Text className="text-white text-base font-jakarta-semibold ml-2">
                Sending...
              </Text>
            </View>
          ) : (
            <View className="flex-row items-center">
              <Ionicons name="mail-outline" size={18} color="#fff" />
              <Text className="text-white text-base font-jakarta-semibold ml-2">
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
