// Lightweight Settings body placeholders; the route keeps header/footer usable.
import LoadingPulse from "@/components/ui/LoadingPulse";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SettingsSkeleton() {
  const insets = useSafeAreaInsets();

  return (
    <LoadingPulse
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing Settings"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      className="flex-1 overflow-hidden pt-5"
      style={{ paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right }}
    >
      <View className="gap-3 rounded-lg border border-inputFieldBorder p-2">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-full bg-inputField" />
          <View className="gap-2">
            <View className="h-4 w-32 rounded bg-inputField" />
            <View className="h-3 w-20 rounded bg-inputField" />
          </View>
        </View>
        <View className="h-20 rounded bg-inputField" />
      </View>
      {[3, 1, 3].map((rows, section) => (
        <View key={section} className="mt-2">
          <View className="h-12 rounded bg-inputField" />
          {Array.from({ length: rows }, (_, row) => (
            <View
              key={row}
              className="min-h-14 flex-row items-center gap-4 border-b border-inputFieldBorder"
            >
              <View className="h-5 w-5 rounded bg-inputField" />
              <View className="h-3 w-32 rounded bg-inputField" />
            </View>
          ))}
        </View>
      ))}
    </LoadingPulse>
  );
}
