import LoadingPulse from "@/components/ui/LoadingPulse";
import { View, Text } from "react-native";
const LABELS: Record<string, string[]> = {
  "/meta-for-income/summary": [
    "Income",
    "Expense",
    "Avg. Daily Income",
    "Avg. Monthly Income",
  ],
  "/meta-for-expense/summary": [
    "Income",
    "Expense",
    "Avg. Daily Expenses",
    "Avg. Monthly Expense",
  ],
  "/meta-for-products/products-summary": [
    "Total Product Track",
    "Total Products Categories",
    "Most Tracked Category",
  ],
  "/meta-for-subscription/subscription-summary": [
    "Active Subscriptions",
    "Total Subscriptions",
    "Recorded Amount",
    "Auto-renewal Amount",
  ],
};
export function isReportSummary(path: string) {
  return !!LABELS[path];
}
export default function ReportSummarySkeleton({
  path,
  active = true,
}: {
  path: string;
  active?: boolean;
}) {
  const labels = LABELS[path] || [];
  const backgrounds = [
    "bg-lightPrimaryGreen",
    "bg-destructiveLight",
    "bg-alertCallBackground",
    "bg-incomeAverageBackground",
  ];
  return (
    <View
      className="gap-2 rounded-lg bg-inputField p-2"
      accessibilityLabel="Loading report values"
    >
      <LoadingPulse active={active} className="gap-2">
        {Array.from({ length: Math.ceil(labels.length / 2) }, (_, index) => (
          <View className="flex-row gap-1" key={index}>
            {labels.slice(index * 2, index * 2 + 2).map((label, column) => (
              <View
                className="min-w-0 flex-1 gap-3 rounded-lg border border-inputFieldBorder bg-white px-2 py-3"
                key={label}
              >
                <View
                  className={`self-start rounded-sm px-2 py-1 ${backgrounds[index * 2 + column]}`}
                >
                  <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryGray">
                    {label}
                  </Text>
                </View>
                <View className="h-6 w-2/3 rounded bg-inputField" />
              </View>
            ))}
          </View>
        ))}
      </LoadingPulse>
    </View>
  );
}
