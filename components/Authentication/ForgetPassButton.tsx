import { useRouter } from "expo-router";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

interface ForgetPassButtonProps {
  isResending: boolean;
  isLoading: boolean;
}
const ForgetPassButton: React.FC<ForgetPassButtonProps> = ({
  isResending,
  isLoading,
}) => {
  const router = useRouter();
  return (
    <View className="mb-[32px] items-start flex-grow">
      <TouchableOpacity
        onPress={() => router.push("/forgot-password")}
        disabled={isResending || isLoading}
      >
        <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryGray leading-normal">
          Forget Password?
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default ForgetPassButton;
