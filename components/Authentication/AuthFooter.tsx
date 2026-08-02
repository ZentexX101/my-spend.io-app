import { useRouter } from "expo-router";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
interface AuthFooterProps {
  isLoading: boolean;
  isResending?: boolean;
  buttonText: string;
}

const AuthFooter: React.FC<AuthFooterProps> = ({
  isLoading,
  isResending,
  buttonText,
}) => {
  const router = useRouter();
  return (
    <View className="flex-row justify-center items-center mt-6 ">
      <Text className="text-[13px] text-inputFieldLabel font-PlusJakartaSans-Regular mr-1">
        {buttonText === "Sign up"
          ? `Don't have an Account?`
          : `Already have an Account?`}
      </Text>
      <TouchableOpacity
        onPress={() =>
          buttonText === "Sign up"
            ? router.push("/sign-up")
            : router.push("/sign-in")
        }
        disabled={isLoading || isResending}
      >
        <Text className="text-[13px] text-primaryGreen font-PlusJakartaSans-medium-500">
          {buttonText}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default AuthFooter;
