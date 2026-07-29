import { useRouter } from "expo-router";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

const PrivacyAndTerms = () => {
  const router = useRouter();
  return (
    <View className="flex items-center justify-center">
      <Text className="text-[13px] text-inputFieldLabel font-PlusJakartaSans-Regular leading-5">
        By continuing you agree to the
      </Text>
      <View className="flex-row">
        <TouchableOpacity onPress={() => router.push("/privacy-policy")}>
          <Text className="text-[13px] text-primaryGreen font-PlusJakartaSans-medium-500 border-b border-primaryGreen leading-5 pb-1">
            Privacy Policy
          </Text>
        </TouchableOpacity>
        <Text className="text-[13px] text-inputFieldLabel font-PlusJakartaSans-Regular leading-5 mx-1">
          and
        </Text>
        <TouchableOpacity onPress={() => router.push("/terms-conditions")}>
          <Text className="text-[13px] text-primaryGreen font-PlusJakartaSans-medium-500 border-b border-primaryGreen leading-5 pb-1">
            Terms & Condition
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default PrivacyAndTerms;
