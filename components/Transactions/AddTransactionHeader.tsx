import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, Text, View } from "react-native";

interface AddTransactionHeaderProps {
  onClose: () => void;
}

export const AddTransactionHeader = ({
  onClose,
}: AddTransactionHeaderProps) => {
  return (
    <View
      className="flex-row items-center justify-between px-4"
      style={{ height: 54 }}
    >
      <Text className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
        Add Transaction
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close add transaction"
        className="h-10 w-10 items-center justify-center"
        hitSlop={8}
        onPress={onClose}
      >
        <MaterialCommunityIcons name="close" size={20} color="#212121" />
      </Pressable>
    </View>
  );
};
