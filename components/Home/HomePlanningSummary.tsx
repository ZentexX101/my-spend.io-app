import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Small live summaries consume the same session stores; no hidden feature screens are mounted.
import { Text, View } from "react-native";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useBudget } from "@/providers/BudgetProvider";
import { useShoppingNotes } from "@/providers/ShoppingNotesProvider";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useAuth } from "@/providers/AuthContexProvider";
import { budgetSummary, formatLocalMoney, monthKey } from "@/utils/budget";
export default function HomePlanningSummary() {
  const navigate = useFeatureNavigation();
  const { budgets } = useBudget();
  const { notes } = useShoppingNotes();
  const { entries } = useExpensePreview();
  const { user } = useAuth();
  const budget = budgets[monthKey()];
  const summary = budget ? budgetSummary(budget, entries) : null;
  return (
    <View className="gap-4">
      <View className="gap-3 rounded-xl border border-inputFieldBorder p-4">
        <Text className="font-PlusJakartaSans-SemiBold text-base">
          Monthly Budget
        </Text>
        <Text className="text-xs text-primaryGray">
          {summary
            ? `Spent ${formatLocalMoney(summary.spent, user?.currency)} · Remaining ${formatLocalMoney(summary.remaining, user?.currency)}`
            : "Plan this month's category limits."}
        </Text>
        <CommonButton
          size="compact"
          variant="secondary"
          buttonText={budget ? "View budget" : "Set up budget"}
          onPressFunc={() => navigate("/budget")}
        />
      </View>
      <View className="gap-3 rounded-xl border border-inputFieldBorder p-4">
        <Text className="font-PlusJakartaSans-SemiBold text-base">
          Recent Notes
        </Text>
        {notes
          .filter((row) => row.status !== "archived")
          .slice(0, 3)
          .map((row) => (
            <ScalePressable
              key={row.id}
              accessibilityRole="button"
              onPress={() =>
                navigate({
                  pathname: "/note-details",
                  params: { id: row.id },
                })
              }
              className="min-h-11 justify-center"
            >
              <Text numberOfLines={1} className="text-sm text-primaryBlack">
                {row.title}
              </Text>
              <Text className="text-xs text-primaryGray">
                {row.status} · {row.items.length} items
              </Text>
            </ScalePressable>
          ))}
        {!notes.some((row) => row.status !== "archived") && (
          <Text className="text-xs text-primaryGray">
            Create a shopping list to see it here.
          </Text>
        )}
        <CommonButton
          size="compact"
          variant="secondary"
          buttonText="All notes"
          onPressFunc={() => navigate("/notes")}
        />
      </View>
    </View>
  );
}
