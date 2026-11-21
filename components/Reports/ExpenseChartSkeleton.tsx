// Inexpensive, pulsing placeholders scoped to the reserved Expense chart region.
import LoadingPulse from "@/components/ui/LoadingPulse";
import { View } from "react-native";

export default function ExpenseChartSkeleton({
  kind,
  active = true,
}: {
  kind: "donut" | "line";
  active?: boolean;
}) {
  return (
    <View
      className="absolute inset-0 items-center justify-center bg-white"
      accessible
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessibilityLabel={`Preparing expense ${kind} chart`}
    >
      {kind === "donut" ? (
        <LoadingPulse
          active={active}
          className="h-44 w-44 items-center justify-center rounded-full border-[18px] border-inputField"
        >
          <View className="h-3 w-16 rounded bg-inputFieldBorder" />
        </LoadingPulse>
      ) : (
        <LoadingPulse active={active} className="h-full w-full gap-8 px-5 py-6">
          {[0, 1, 2, 3, 4].map((row) => (
            <View key={row} className="h-1 rounded bg-inputField" />
          ))}
        </LoadingPulse>
      )}
    </View>
  );
}
