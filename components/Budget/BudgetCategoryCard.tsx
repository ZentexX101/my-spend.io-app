// Server summary values are rendered directly; stable callbacks keep unrelated dialogs cheap.
import { memo } from "react";
import { Text, View } from "react-native";
import { BudgetCategoryArt } from "./BudgetOverviewCard";
import {
  PlanningBadge,
  PlanningStats,
  PlanningCheck,
} from "@/components/Planning/PlanningPresentation";
import { ProgressBar } from "@/components/ui/FeatureControls";
import ScalePressable from "@/components/ui/ScalePressable";
import BudgetButton from "./BudgetButton";
import type { BudgetCategory } from "@/api/apis/budgetService";

export default memo(function BudgetCategoryCard({
  row,
  money,
  disabled,
  onEdit,
  onSpending,
  onRollover,
}: {
  row: BudgetCategory;
  money: (value: number) => string;
  disabled: boolean;
  onEdit: (kind: "category" | "move", id: string) => void;
  onSpending: (name: string) => void;
  onRollover: (row: BudgetCategory) => void;
}) {
  return (
    <View className="gap-3 rounded-2xl border border-inputFieldBorder bg-white p-4">
      <View className="flex-row flex-wrap items-center gap-3">
        <BudgetCategoryArt name={row.categoryName} />
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
            {row.categoryName}
          </Text>
          <Text className="text-xs text-primaryGray">
            Limit {money(row.effectiveBudget!)}
          </Text>
        </View>
        <PlanningBadge status={row.status!} />
      </View>
      <PlanningStats
        metrics={[
          { label: "Spent", value: money(row.spent!) },
          { label: "Remaining", value: money(row.remaining!) },
        ]}
      />
      <Text className="text-xs text-primaryGray">
        Rollover {money(row.rolloverAmount)}
      </Text>
      <ProgressBar percent={row.percentageUsed!} />
      <View className="flex-row flex-wrap gap-2">
        {(
          [
            ["category", "Edit"],
            ["move", "Move money"],
          ] as const
        ).map(([kind, label]) => (
          <BudgetButton
            key={kind}
            variant="secondary"
            buttonText={label}
            disabledCondition1={disabled}
            onPressFunc={() => onEdit(kind, row.categoryId)}
          />
        ))}
        <BudgetButton
          variant="secondary"
          buttonText="View spending"
          onPressFunc={() => onSpending(row.categoryName)}
        />
      </View>
      <ScalePressable
        disabled={disabled}
        accessibilityRole="switch"
        accessibilityState={{ checked: row.rolloverEnabled, disabled }}
        onPress={() => onRollover(row)}
        style={{ minHeight: 44 }}
        className="flex-row items-center justify-between rounded-xl bg-subtleSurface px-3"
      >
        <Text className="text-xs text-primaryGreen">
          Rollover {row.rolloverEnabled ? "On" : "Off"}
        </Text>
        <PlanningCheck checked={row.rolloverEnabled} switchStyle />
      </ScalePressable>
    </View>
  );
});
