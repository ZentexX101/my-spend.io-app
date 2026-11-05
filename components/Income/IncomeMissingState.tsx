// Handles stale/deleted/invalid Income IDs without a blank detail or edit page.
import CommonButton from "@/components/CommonButton";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function IncomeMissingState({ onBack }: { onBack: () => void }) {
  return (
    <SafeAreaView
      className="flex-1 justify-center bg-white px-5"
      edges={["top", "bottom", "left", "right"]}
    >
      <View className="gap-4">
        <Text
          accessibilityRole="header"
          className="text-center font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
        >
          Income not found
        </Text>
        <Text className="text-center font-PlusJakartaSans-Regular text-sm text-primaryGray">
          This preview entry is no longer available.
        </Text>
        <CommonButton buttonText="Back to Incomes" onPressFunc={onBack} />
      </View>
    </SafeAreaView>
  );
}
