import LoadingPulse from "@/components/ui/LoadingPulse";
import { View } from "react-native";

export default function BudgetSkeleton({ setup = false }: { setup?: boolean }) {
  return (
    <LoadingPulse
      accessibilityRole="progressbar"
      accessibilityLabel={setup ? "Preparing Budget setup" : "Loading Budget"}
      className="gap-4"
    >
      <View className="h-12 rounded-xl bg-inputField" />
      <View className="h-32 rounded-2xl bg-inputField" />
      <View className="h-20 rounded-xl bg-inputField" />
      {!setup && <View className="h-32 rounded-2xl bg-inputField" />}
    </LoadingPulse>
  );
}
