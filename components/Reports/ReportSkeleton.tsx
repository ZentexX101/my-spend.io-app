// Shows report-shaped placeholders while the pager prepares its first layout.
import { View } from "react-native";
import LoadingPulse from "@/components/ui/LoadingPulse";

export default function ReportSkeleton({
  active = true,
}: {
  active?: boolean;
}) {
  return (
    <LoadingPulse
      active={active}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing report layout"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      className="flex-1 overflow-hidden px-4 pt-4"
    >
      <View className="gap-3">
        {[0, 1].map((row) => (
          <View key={row} className="flex-row gap-3">
            {[0, 1].map((column) => (
              <View
                key={column}
                className="flex-1 gap-4 rounded-xl bg-inputField p-3"
              >
                <View className="h-3 w-20 rounded bg-inputFieldBorder" />
                <View className="h-5 w-16 rounded bg-inputFieldBorder" />
              </View>
            ))}
          </View>
        ))}

        <View className="gap-5 rounded-xl border border-inputFieldBorder p-4">
          <View className="h-4 w-36 rounded bg-inputFieldBorder" />
          <View className="h-48 rounded-lg bg-inputField" />
        </View>

        <View className="gap-4 rounded-xl border border-inputFieldBorder p-4">
          <View className="h-4 w-40 rounded bg-inputFieldBorder" />
          {[0, 1, 2].map((row) => (
            <View key={row} className="h-10 rounded-lg bg-inputField" />
          ))}
        </View>
      </View>
    </LoadingPulse>
  );
}
