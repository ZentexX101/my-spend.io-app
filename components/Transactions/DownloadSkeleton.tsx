import LoadingPulse from "@/components/ui/LoadingPulse";
import { Text, View } from "react-native";

// Match CommonButton's text metrics and padding, including accessibility font scaling.
export default function DownloadSkeleton() {
  return (
    <LoadingPulse
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing download"
      pointerEvents="none"
    >
      <View className="min-h-11 items-center justify-center rounded-xl bg-inputField py-4">
        <Text
          accessible={false}
          className="font-PlusJakartaSans-SemiBold text-lg opacity-0"
        >
          Download
        </Text>
      </View>
    </LoadingPulse>
  );
}
