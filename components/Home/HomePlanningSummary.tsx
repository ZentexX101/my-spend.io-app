import LoadingDots from "@/components/ui/LoadingDots";
import { Ionicons } from "@expo/vector-icons";
import {
  PlanningBadge,
  PlanningCard,
  PlanningHeading,
} from "@/components/Planning/PlanningPresentation";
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
  const [year, month] = (query.data?.month ?? monthKey())
    .split("-")
    .map(Number);
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString(
    undefined,
    { month: "long", year: "numeric" },
  );
  const money = (value: number) => formatLocalMoney(value, user?.currency);
  // Clamp the visual track only; server percentage, remaining and status stay authoritative.
  const progressColor =
    summary?.status === "over_budget"
      ? "#DC4540"
      : summary?.status === "warning" || summary?.status === "unbudgeted"
        ? "#AE6600"
        : "#00A46B";
  return (
    <View className="gap-4">
      <PlanningCard>
        <PlanningHeading
          title="Monthly Budget"
          description={monthLabel}
          icon="wallet-outline"
        />
        <View className="h-5 justify-center">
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
        {summary ? (
          <>
            <View className="gap-1">
              <Text className="font-PlusJakartaSans-SemiBold text-xl text-primaryBlack">
                {money(summary.totalSpent)}
              </Text>
              <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                Spent / {money(summary.effectiveBudget)} budget
              </Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                text: `${summary.percentageUsed}% budget used`,
              }}
              className="h-1.5 overflow-hidden rounded-full bg-inputField"
            >
              <View
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(100, summary.percentageUsed))}%`,
                  backgroundColor: progressColor,
                }}
              />
            </View>
            <View className="flex-row flex-wrap gap-3">
              <View className="min-w-[100px] flex-1 gap-1">
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  Remaining
                </Text>
                <Text
                  className={`font-PlusJakartaSans-SemiBold text-sm ${summary.remaining < 0 ? "text-destructive" : "text-primaryBlack"}`}
                >
                  {money(summary.remaining)}
                </Text>
              </View>
              <View className="min-w-[100px] flex-1 gap-1">
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  Budget used
                </Text>
                <Text
                  className="font-PlusJakartaSans-SemiBold text-sm"
                  style={{ color: progressColor }}
                >
                  {summary.percentageUsed}%
                </Text>
              </View>
            </View>
            <PlanningBadge status={summary.status} />
            <View className="border-t border-inputFieldBorder">
              <ScalePressable
                accessibilityRole="button"
                onPress={() => navigate("/budget")}
                className="min-h-11 flex-row items-center justify-between gap-2"
              >
                <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryGreen">
                  View budget
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color="#00A46B"
                  accessible={false}
                />
              </ScalePressable>
            </View>
          </>
        ) : query.data?.hasBudget === false ? (
          <>
            <View className="items-center gap-2 py-2">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-lightPrimaryGreen">
                <Ionicons
                  name="pie-chart-outline"
                  size={22}
                  color="#00A46B"
                  accessible={false}
                />
              </View>
              <Text className="text-center font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                Plan your month
              </Text>
              <Text className="text-center font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                Set category limits and keep track of your spending.
              </Text>
            </View>
            <CommonButton
              size="compact"
              buttonText="Set up budget"
              onPressFunc={() => navigate("/budget")}
            />
          </>
        ) : query.isError ? (
          <Text className="text-xs text-primaryGray">
            Budget summary unavailable.
          </Text>
        ) : null}
      </PlanningCard>
      <PlanningCard>
        <View className="flex-row flex-wrap items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-alertSurface">
            <Ionicons
              name="document-text-outline"
              size={18}
              color="#AE6600"
              accessible={false}
            />
          </View>
          <Text
            accessibilityRole="header"
            className="flex-1 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
          >
            Recent Notes
          </Text>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="All notes"
            onPress={() => navigate("/notes")}
            className="min-h-11 flex-row items-center gap-1"
          >
            <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryGreen">
              All notes
            </Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color="#00A46B"
              accessible={false}
            />
          </ScalePressable>
        </View>
        <View className="h-5 justify-center">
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
        {notes.map((row, index) => (
          <ScalePressable
            key={row.id}
            accessibilityRole="button"
            onPress={() =>
              navigate({
                pathname: "/note-details",
                params: { id: row.id },
              })
            }
            className={`min-h-11 flex-row items-center gap-3 py-3 ${index ? "border-t border-inputFieldBorder" : ""}`}
          >
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lightPrimaryGreen">
              <Ionicons
                name="list-outline"
                size={18}
                color="#00A46B"
                accessible={false}
              />
            </View>
            <View className="min-w-0 flex-1 gap-1.5">
              <Text
                numberOfLines={2}
                className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
              >
                {row.title}
              </Text>
              <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                {row.category} / {row.totalItems} items
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                <PlanningBadge status={row.status} />
                <Text className="font-PlusJakartaSans-Regular text-[11px] text-primaryGray">
                  {new Date(row.updatedAt).toLocaleDateString()}
                </Text>
              </View>
            </View>
            <Ionicons
              name="chevron-forward"
              size={15}
              color="#545454"
              accessible={false}
            />
          </ScalePressable>
        ))}
        {recent.data && notes.length === 0 && (
          <View className="items-center gap-2 py-2">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-inputField">
              <Ionicons
                name="list-outline"
                size={22}
                color="#545454"
                accessible={false}
              />
            </View>
            <Text className="text-center font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
              Your next list starts here
            </Text>
            <Text className="text-center font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
              Create a shopping list to see it here.
            </Text>
          </View>
        )}
        {!notes.length && recent.data && (
          <CommonButton
            size="compact"
            buttonText="Create Note"
            onPressFunc={() => navigate("/note-edit")}
          />
        )}
      </PlanningCard>
    </View>
  );
}
