// Figma standalone illustrations shared by Income/Expense empty summaries and logs.
import EmptyLog from "@/assets/illustrations/transaction-empty-log.svg";
import { Image } from "expo-image";
import { Text, View } from "react-native";

export default function TransactionEmptyState({
  message,
  log = false,
}: {
  message: string;
  log?: boolean;
}) {
  return (
    <View className={`items-center gap-1 ${log ? "py-10" : "py-2"}`}>
      {log ? (
        <EmptyLog />
      ) : (
        <Image
          source={require("@/assets/illustrations/transaction-empty-summary.png")}
          style={{ width: 60, height: 60 }}
          contentFit="contain"
          accessible={false}
        />
      )}
      <Text className="text-center font-PlusJakartaSans-medium-500 text-[10px] text-primaryBlack">
        {message}
      </Text>
    </View>
  );
}
