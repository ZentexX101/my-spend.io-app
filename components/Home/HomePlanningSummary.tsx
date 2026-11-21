import LoadingDots from "@/components/ui/LoadingDots";
import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Small Budget and latest4 Notes queries reuse account cache; no hidden feature screens are mounted.
import { Text, View } from "react-native";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useBudgetSummary } from "@/hooks/useBudgetData";
import { useNotesList } from "@/hooks/useNotesData";

import { useAuth } from "@/providers/AuthContexProvider";
import { formatLocalMoney, monthKey } from "@/utils/budget";
export default function HomePlanningSummary() {
  const navigate = useFeatureNavigation();
  const query = useBudgetSummary(monthKey());
  const recent = useNotesList({ page: 1, limit: 4 });
  const notes = recent.data?.notes ?? [];

  const { user } = useAuth();
  const summary = query.data?.hasBudget ? query.data : null;
  const budget = summary;
  return (
    <View className="gap-4">
      <View className="gap-3 rounded-xl border border-inputFieldBorder p-4">
        <View className="flex-row items-center gap-2">
          <Text className="font-PlusJakartaSans-SemiBold text-base">
            Monthly Budget
          </Text>
          {query.isFetching && query.data !== undefined && (
            <LoadingDots label="Refreshing monthly budget" height={20} />
          )}
        </View>
        {query.data === undefined && !query.isError ? (
          <View
            accessibilityLabel="Loading monthly Budget"
            className="h-12 rounded bg-inputField"
          />
        ) : null}
        {query.isError && (
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Retry Budget summary"
            onPressFunc={() => void query.refetch()}
          />
        )}
        <Text className="text-xs text-primaryGray">
          {summary
            ? `Spent ${formatLocalMoney(summary.totalSpent, user?.currency)} · Remaining ${formatLocalMoney(summary.remaining, user?.currency)}`
            : query.data
              ? "Plan this month's category limits."
              : "Budget summary unavailable."}
        </Text>
        <CommonButton
          size="compact"
          variant="secondary"
          buttonText={budget ? "View budget" : "Set up budget"}
          onPressFunc={() => navigate("/budget")}
        />
      </View>
      <View className="gap-3 rounded-xl border border-inputFieldBorder p-4">
        <View className="flex-row items-center gap-2">
          <Text className="font-PlusJakartaSans-SemiBold text-base">
            Recent Notes
          </Text>
          {recent.isFetching && recent.data !== undefined && (
            <LoadingDots label="Refreshing recent notes" height={20} />
          )}
        </View>
        {recent.data === undefined && !recent.isError && (
          <View
            accessibilityLabel="Loading Recent Notes"
            className="h-24 rounded-lg bg-inputField"
          />
        )}
        {recent.isError && (
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Retry Recent Notes"
            onPressFunc={() => void recent.refetch()}
          />
        )}
        {notes.map((row) => (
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
              {row.category} - {row.status} - {row.totalItems} items -{" "}
              {new Date(row.updatedAt).toLocaleDateString()}
            </Text>
          </ScalePressable>
        ))}
        {recent.data && notes.length === 0 && (
          <Text className="text-xs text-primaryGray">
            Create a shopping list to see it here.
          </Text>
        )}
        {!notes.length && recent.data && (
          <CommonButton
            size="compact"
            buttonText="Create Note"
            onPressFunc={() => navigate("/note-edit")}
          />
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
