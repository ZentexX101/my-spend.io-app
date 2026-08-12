import React from "react";
import { Text, View } from "react-native";

interface AuthHeaderProps {
  title: string;
  subtitle: string;
  needDivider?: boolean;
}

const AuthHeader: React.FC<AuthHeaderProps> = ({
  title,
  subtitle,
  needDivider = false,
}) => {
  return (
    <View>
      <Text className="text-lg font-PlusJakartaSans-Bold-700 text-primaryBlack mb-2 ">
        {title}
      </Text>
      {needDivider ? (
        <>
          <Text className="font-PlusJakartaSans-Regular text-[12px] text-primaryGray mb-3 leading-[18px] ">
            {subtitle}
          </Text>
          <View className="bg-dividerLine h-[1px] mb-6" />
        </>
      ) : (
        <Text className="font-PlusJakartaSans-Regular text-[12px] text-primaryGray mb-6 leading-[18px] ">
          {subtitle}
        </Text>
      )}
    </View>
  );
};

export default AuthHeader;
