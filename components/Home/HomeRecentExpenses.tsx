import useReadFetching from "@/hooks/useReadFetching";
// Shows the latest saved expenses on Home, or the existing empty state.
import InlineRetry from "@/components/ui/InlineRetry";
import DataRegion from "@/components/ui/DataRegion";
import { HomeRecentExpensesEmpty } from "@/components/Home/HomeRecentExpensesEmpty";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import ScalePressable from "@/components/ui/ScalePressable";
import HomeSectionHeader from "./HomeSectionHeader";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { parseDateOnly } from "@/utils/date";
import { formatLocalMoney } from "@/utils/budget";
import { useAuth } from "@/providers/AuthContexProvider";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Text, View } from "react-native";

const RECENT_EXPENSE_LIMIT = 5;

export default function HomeRecentExpenses() {
  const { user } = useAuth();
  const router = useRouter();
  const { entries, loading, error, refetch } = useExpensePreview();

  const fetching = useReadFetching([["expenses", "collection"]]);
  const recentExpenses = useMemo(
    () =>
      [...entries]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, RECENT_EXPENSE_LIMIT),
    [entries],
  );

  if (loading || fetching || (!recentExpenses.length && error))
    return (
      <View className="gap-2">
        <Text className="font-PlusJakartaSans-SemiBold text-[16px] leading-[22px] text-primaryBlack">
          Recent Expenses
        </Text>
        <DataRegion
          loading={loading || fetching}
          error={error}
          retry={refetch}
        />
      </View>
    );
  if (!recentExpenses.length) {
    return (
      <HomeRecentExpensesEmpty
        onAddExpense={() =>
          router.push({
            pathname: "/add-transaction",
            params: { initialType: "expense" },
          })
        }
      />
    );
  }

  return (
    <View className="gap-2">
      <HomeSectionHeader
        title="Recent Expenses"
        seeAllAccessibilityLabel="See all expenses"
        onSeeAll={() => router.navigate("/expense")}
      />
      {!!error && (
        <InlineRetry
          message="Could not refresh recent expenses."
          onRetry={refetch}
        />
      )}

      {recentExpenses.map((entry) => (
        <ScalePressable
          key={entry.id}
          accessibilityRole="button"
          accessibilityLabel={`View ${entry.name}, ${formatLocalMoney(entry.amount, user?.currency)}`}
          onPress={() =>
            router.push({
              pathname: "/expense-details",
              params: { id: entry.id },
            })
          }
          className="min-h-14 flex-row items-center gap-2 rounded border border-inputFieldBorder bg-white p-3 web:cursor-pointer"
        >
          <ExpenseCategoryIcon category={entry.category} />

          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-PlusJakartaSans-medium-500 text-[14px] text-primaryBlack">
              {entry.name}
            </Text>

            <Text className="font-PlusJakartaSans-Regular text-[12px] text-primaryGray">
              {parseDateOnly(entry.date)?.toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
                year: "numeric",
              })}
            </Text>
          </View>

          <Text className="max-w-[45%] shrink font-PlusJakartaSans-medium-500 text-sm text-validationError">
            {formatLocalMoney(entry.amount, user?.currency)}
          </Text>
        </ScalePressable>
      ))}
    </View>
  );
}
