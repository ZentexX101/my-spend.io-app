// Presents server-owned Budget totals without recomputing allocations, thresholds or rollover.
import type { BudgetSummary } from "@/api/apis/budgetService";
import {
  PlanningBadge,
  PlanningCard,
  PlanningHeading,
  PlanningStats,
} from "@/components/Planning/PlanningPresentation";
import { ProgressBar } from "@/components/ui/FeatureControls";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
import { Text, View } from "react-native";

export default function BudgetOverviewCard({
  summary,
  money,
}: {
  summary: BudgetSummary;
  money: (value: number) => string;
}) {
  return (
    <View className="gap-3">
      <PlanningCard
        tone={
          summary.status === "over_budget"
            ? "danger"
            : summary.status === "warning"
              ? "warning"
              : "mint"
        }
      >
        <PlanningHeading
          title="Left to spend"
          icon="wallet-outline"
          accessory={<PlanningBadge status={summary.status} />}
        />
        <Text
          className={`font-PlusJakartaSans-SemiBold text-2xl ${summary.remaining < 0 ? "text-destructive" : "text-primaryBlack"}`}
        >
          {money(summary.remaining)}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
          Spent {money(summary.totalSpent)} of {money(summary.effectiveBudget)}
        </Text>
        <ProgressBar percent={summary.percentageUsed} />
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
          {summary.percentageUsed}% used
        </Text>
      </PlanningCard>
      <PlanningStats
        metrics={[
          { label: "Expected Income", value: money(summary.expectedIncome) },
          {
            label: "Available to Budget",
            value: money(summary.availableToBudget),
          },
          { label: "Planned Budget", value: money(summary.plannedBudget) },
          { label: "Effective Budget", value: money(summary.effectiveBudget) },
        ]}
      />
      <View className="gap-1 rounded-xl bg-subtleSurface p-3">
        <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
          Projected spend: {money(summary.projectedSpend)}
        </Text>
        {summary.safeDailySpend !== null && (
          <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
            Safe daily spend: {money(summary.safeDailySpend)}
          </Text>
        )}
      </View>
    </View>
  );
}

export function BudgetCategoryArt({ name }: { name: string }) {
  const category = EXPENSE_CATEGORY_OPTIONS.find(
    (row) => row.name.toLowerCase() === name.toLowerCase(),
  );
  const initialBackground = useCustomInitialBackground(
    "Expense",
    { id: name, name },
    !category,
  );
  return (
    <View
      className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-inputField"
      style={!category ? { backgroundColor: initialBackground } : undefined}
    >
      {category ? (
        <ExpenseCategoryIcon category={category} />
      ) : (
        <Text className="font-PlusJakartaSans-SemiBold text-sm text-white">
          {name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}
