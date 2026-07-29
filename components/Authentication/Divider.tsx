import React from "react";
import { Text, View } from "react-native";

const Divider = () => {
  return (
    <View className="flex-row items-center justify-center mt-4 mb-4 mx-12">
      <View className="h-[1px] bg-dividerLine flex-1" />
      <Text className="text-center text-xs text-inputFieldLabel mx-2 font-PlusJakartaSans-Regular">
        or
      </Text>
      <View className="h-[1px] bg-dividerLine flex-1" />
    </View>
  );
};

export default Divider;
