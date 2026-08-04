import React from "react";
import { Text, View } from "react-native";

interface AuthHeaderProps {
  title: string;
  subtitle: string;
}

const AuthHeader: React.FC<AuthHeaderProps> = ({ title, subtitle }) => {
  return (
    <View>
      <Text className="text-lg font-PlusJakartaSans-Bold-700 text-primaryBlack mb-2 ">
        {title}
      </Text>
      <Text className="font-PlusJakartaSans-Regular text-[12px] text-primaryGray mb-6 leading-[18px] ">
        {subtitle}
      </Text>
    </View>
  );
};

export default AuthHeader;
