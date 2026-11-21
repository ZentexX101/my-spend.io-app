// Shared statistic-card layout; feature screens own calculations and formatting.
import { Text, View } from "react-native";
import LoadingDots from "@/components/ui/LoadingDots";

interface TransactionMetric {
  label: string;
  value: string;
  background: string;
  foreground: string;
}

export default function TransactionMetricCards({
  metrics,
  valueSize = "base",
  badgeRadius = "sm",
  loading = false,
}: {
  metrics: TransactionMetric[];
  valueSize?: "xs" | "base";
  badgeRadius?: "sm" | "default";
  loading?: boolean;
}) {
  return (
    <View className="flex-row gap-1">
      {metrics.map((metric) => (
        <View
          key={metric.label}
          className="min-w-0 flex-1 gap-3 rounded-lg border border-inputFieldBorder bg-white px-2 py-3"
        >
          <View
            className={`self-start px-2 py-1 ${
              badgeRadius === "sm" ? "rounded-sm" : "rounded"
            } ${metric.background}`}
          >
            <Text
              className={`font-PlusJakartaSans-medium-500 text-[10px] ${metric.foreground}`}
            >
              {metric.label}
            </Text>
          </View>
          {loading ? (
            <LoadingDots
              label={`Loading ${metric.label}`}
              height={valueSize === "xs" ? 16 : 24}
            />
          ) : (
            <Text
              className={`font-PlusJakartaSans-medium-500 text-primaryBlack ${
                valueSize === "xs" ? "text-xs" : "text-base"
              }`}
            >
              {metric.value}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}
