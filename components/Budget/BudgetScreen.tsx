import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Website Budget capabilities adapted to a single native page and small local draft dialogs.
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import FeaturePage, { LocalNotice } from "@/components/ui/FeaturePage";
import {
  FeatureChoice,
  FeatureField,
  FeatureModal,
  ProgressBar,
} from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useBudget } from "@/providers/BudgetProvider";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import {
  budgetSummary,
  copyBudget,
  formatLocalMoney,
  monthKey,
  monthRange,
  shiftMonth,
  moveAllocation,
  parseMoney,
  type LocalBudget,
} from "@/utils/budget";

type Operation = { kind: "edit" | "move" | "settings" | "ai"; id?: string };
export default function BudgetScreen() {
  const navigate = useFeatureNavigation();
  const { month: requested } = useLocalSearchParams<{ month?: string }>();
  const [month, setMonth] = useState(() => {
    try {
      if (requested) {
        monthRange(requested);
        return requested;
      }
    } catch {}
    return monthKey();
  });
  const { budgets, save } = useBudget();
  const { entries } = useExpensePreview();
  const { user } = useAuth();
  const { showConfirm, showInfo, showError } = useAlertDialog();
  const [operation, setOperation] = useState<Operation | null>(null);
  const budget = budgets[month];
  const summary = useMemo(
    () => (budget ? budgetSummary(budget, entries) : null),
    [budget, entries],
  );
  const money = (value: number) => formatLocalMoney(value, user?.currency);
  const openSetup = () =>
    navigate({ pathname: "/budget-setup", params: { month } });
  const copy = () => {
    const previous = budgets[shiftMonth(month, -1)];
    if (!previous)
      return showInfo(
        "There is no previous-month budget in this session.",
        "Nothing to copy",
      );
    showConfirm(
      `Copy ${previous.month} limits/preferences to ${month}? Existing limits will be replaced. Actual spending is not copied.`,
      () => {
        try {
          save(copyBudget(previous, month));
        } catch (error) {
          showError((error as Error).message);
        }
      },
      "Copy previous budget",
    );
  };
  return (
    <FeaturePage title="Budget">
      <LocalNotice />
      <View className="flex-row items-center justify-between gap-2">
        <CommonButton
          size="compact"
          variant="secondary"
          buttonText="‹"
          onPressFunc={() => {
            setOperation(null);
            try {
              setMonth(shiftMonth(month, -1));
            } catch (error) {
              showError((error as Error).message);
            }
          }}
        />
        <Text className="font-PlusJakartaSans-SemiBold text-base">{month}</Text>
        <CommonButton
          size="compact"
          variant="secondary"
          buttonText="›"
          onPressFunc={() => {
            setOperation(null);
            try {
              setMonth(shiftMonth(month, 1));
            } catch (error) {
              showError((error as Error).message);
            }
          }}
        />
      </View>
      {!budget || !summary ? (
        <View className="gap-4 rounded-xl border border-inputFieldBorder p-4">
          <Text className="font-PlusJakartaSans-SemiBold text-lg">
            Plan your month
          </Text>
          <Text className="font-PlusJakartaSans-Regular text-sm text-primaryGray">
            Set expected income, category limits and preferences. This does not
            add transactions.
          </Text>
          <CommonButton buttonText="Create budget" onPressFunc={openSetup} />
          <CommonButton
            variant="secondary"
            buttonText="Copy previous month"
            onPressFunc={copy}
          />
        </View>
      ) : (
        <>
          <View className="gap-3 rounded-xl bg-inputField p-4">
            {[
              ["Expected Income", budget.income],
              ["Planned Budget", summary.planned],
              ["Total Spent", summary.spent],
              ["Left to Spend", summary.remaining],
              ["Available to Budget", summary.unallocated],
            ].map(([label, value]) => (
              <View
                key={String(label)}
                className="flex-row justify-between gap-2"
              >
                <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  {label}
                </Text>
                <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                  {money(Number(value))}
                </Text>
              </View>
            ))}
          </View>
          <ProgressBar
            percent={
              summary.planned ? (summary.spent / summary.planned) * 100 : 0
            }
          />
          <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
            {summary.remaining < 0
              ? "Over budget"
              : summary.planned && summary.spent >= summary.planned * 0.8
                ? "Approaching your limits"
                : "Budget is on track"}{" "}
            · Based on recorded local expenses.
          </Text>
          <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
            Projected spend: {money(summary.projected)}
            {summary.safeDaily !== null
              ? ` · Safe daily spend: ${money(summary.safeDaily)}`
              : ""}
            . Projection is a simple daily-rate estimate. Safe daily spend
            awaits the API rule.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <CommonButton
              size="compact"
              buttonText="Edit budget"
              onPressFunc={openSetup}
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="Copy previous"
              onPressFunc={copy}
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="Settings"
              onPressFunc={() => setOperation({ kind: "settings" })}
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="AI Budget Builder"
              onPressFunc={() => setOperation({ kind: "ai" })}
            />
          </View>
          <Text className="font-PlusJakartaSans-SemiBold text-base">
            Category budgets
          </Text>
          {!summary.categories.length && (
            <Text className="text-sm text-primaryGray">
              No category limits yet. Edit budget to add allocations.
            </Text>
          )}
          {summary.categories.map((row) => (
            <View
              key={row.id}
              className="gap-3 rounded-xl border border-inputFieldBorder p-4"
            >
              <View className="flex-row justify-between gap-2">
                <Text className="flex-1 font-PlusJakartaSans-SemiBold text-sm">
                  {row.name}
                </Text>
                <Text className="text-xs text-primaryGray">{row.status}</Text>
              </View>
              <Text className="text-xs text-primaryGray">
                Spent {money(row.spent)} / {money(row.amount)} · Remaining{" "}
                {money(row.remaining)}
              </Text>
              <ProgressBar percent={row.percent} />
              <View className="flex-row flex-wrap gap-2">
                <CommonButton
                  variant="secondary"
                  size="compact"
                  buttonText="Edit"
                  onPressFunc={() => setOperation({ kind: "edit", id: row.id })}
                />
                <CommonButton
                  variant="secondary"
                  size="compact"
                  buttonText="Move money"
                  onPressFunc={() => setOperation({ kind: "move", id: row.id })}
                />
                <CommonButton
                  variant="secondary"
                  size="compact"
                  buttonText="View spending"
                  onPressFunc={() =>
                    navigate({
                      pathname: "/expense",
                      params: { budgetMonth: month, budgetCategory: row.name },
                    })
                  }
                />
              </View>
              <ScalePressable
                accessibilityRole="switch"
                accessibilityState={{ checked: row.rollover }}
                onPress={() => {
                  if (!budget.allocations.some((item) => item.id === row.id))
                    return showInfo("Add an allocation first.");
                  save({
                    ...budget,
                    allocations: budget.allocations.map((item) =>
                      item.id === row.id
                        ? { ...item, rollover: !item.rollover }
                        : item,
                    ),
                  });
                  showInfo(
                    "Rollover preference saved locally. Carried amounts await the verified API rule.",
                    "Rollover preview",
                  );
                }}
                className="min-h-11 justify-center"
              >
                <Text className="text-xs text-primaryGreen">
                  Rollover {row.rollover ? "On" : "Off"} · preference only
                </Text>
              </ScalePressable>
            </View>
          ))}
        </>
      )}
      {operation && budget && (
        <BudgetOperation
          key={`${month}:${operation.kind}:${operation.id}`}
          budget={budget}
          operation={operation}
          onClose={() => setOperation(null)}
        />
      )}
    </FeaturePage>
  );
}

function BudgetOperation({
  budget,
  operation,
  onClose,
}: {
  budget: LocalBudget;
  operation: Operation;
  onClose: () => void;
}) {
  const { save } = useBudget();
  const { entries } = useExpensePreview();
  const { showError, showConfirm, showInfo } = useAlertDialog();
  const summary = budgetSummary(budget, entries);
  const target = summary.categories.find((row) => row.id === operation.id);
  const [amount, setAmount] = useState(
    operation.kind === "move" ? "" : String(target?.amount ?? ""),
  );
  const [source, setSource] = useState("");
  const [thresholds, setThresholds] = useState([...budget.thresholds]);
  const [aiStep, setAiStep] = useState(0);
  const [answer, setAnswer] = useState("");
  const [sample, setSample] = useState(false);
  const submit = () => {
    try {
      if (operation.kind === "settings") save({ ...budget, thresholds });
      else if (operation.kind === "move")
        save(
          moveAllocation(
            budget,
            source,
            operation.id ?? "",
            parseMoney(amount, true),
            entries,
          ),
        );
      else if (target)
        save({
          ...budget,
          allocations: budget.allocations.some((row) => row.id === target.id)
            ? budget.allocations.map((row) =>
                row.id === target.id
                  ? { ...row, amount: parseMoney(amount) }
                  : row,
              )
            : [
                ...budget.allocations,
                {
                  id: target.id,
                  name: target.name,
                  amount: parseMoney(amount),
                  rollover: false,
                },
              ],
        });
      onClose();
    } catch (error) {
      showError((error as Error).message);
    }
  };
  return (
    <FeatureModal
      title={
        operation.kind === "ai"
          ? "AI Budget Builder · design preview"
          : operation.kind === "settings"
            ? "Budget settings"
            : operation.kind === "move"
              ? `Cover ${target?.name ?? "category"}`
              : `Edit ${target?.name ?? "category"}`
      }
      onClose={onClose}
    >
      {operation.kind === "ai" ? (
        <>
          <Text className="text-xs text-primaryGray">
            No AI service request is made. Answers are draft-only and reset on
            Close.
          </Text>
          <Text className="font-PlusJakartaSans-SemiBold text-sm">
            {
              [
                "What are your monthly priorities?",
                "Any unusual spending this month?",
                "Review a sample allocation?",
              ][aiStep]
            }
          </Text>
          <FeatureField
            label="Your answer (design preview)"
            value={answer}
            onChangeText={setAnswer}
            multiline
          />
          <CommonButton
            buttonText={aiStep < 2 ? "Next question" : "Show sample plan"}
            onPressFunc={() =>
              aiStep < 2
                ? (setAiStep(aiStep + 1), setAnswer(""))
                : setSample(true)
            }
          />
          {sample && (
            <>
              <Text className="text-sm text-primaryGray">
                Sample only: divide current expected income equally among your
                existing allocated categories. This is not an AI recommendation.
              </Text>
              <CommonButton
                buttonText="Apply sample to local budget"
                onPressFunc={() => {
                  if (!budget.allocations.length)
                    return showInfo("Allocate categories first.");
                  showConfirm(
                    "Replace category limits with this explicitly demonstrated sample?",
                    () => {
                      const cents = Math.round(budget.income * 100);
                      const each = Math.floor(
                        cents / budget.allocations.length,
                      );
                      save({
                        ...budget,
                        allocations: budget.allocations.map((row, index) => ({
                          ...row,
                          amount:
                            (index === budget.allocations.length - 1
                              ? cents - each * index
                              : each) / 100,
                        })),
                      });
                      onClose();
                    },
                    "Apply sample plan",
                  );
                }}
              />
            </>
          )}
          <CommonButton
            variant="secondary"
            buttonText="Generate with AI (not connected)"
            onPressFunc={() =>
              showInfo(
                "Actual generation, history and usage limits will be connected with the Budget AI API.",
              )
            }
          />
          <CommonButton
            variant="secondary"
            buttonText="Restart"
            onPressFunc={() => {
              setAiStep(0);
              setAnswer("");
              setSample(false);
            }}
          />
        </>
      ) : operation.kind === "settings" ? (
        <>
          {[80, 100].map((value) => (
            <ScalePressable
              key={value}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: thresholds.includes(value) }}
              onPress={() =>
                setThresholds((current) =>
                  current.includes(value)
                    ? current.filter((item) => item !== value)
                    : [...current, value],
                )
              }
              className="min-h-12 justify-center rounded bg-inputField px-3"
            >
              <Text>
                {thresholds.includes(value) ? "☑" : "☐"} {value}% alert
              </Text>
            </ScalePressable>
          ))}
          <Text className="text-xs text-primaryGray">
            Preference only. Notifications are not scheduled or delivered.
          </Text>
          <CommonButton buttonText="Save preferences" onPressFunc={submit} />
        </>
      ) : (
        <>
          {operation.kind === "move" && (
            <>
              <Text className="text-xs text-primaryGray">
                Changes planning allocations only; expense records stay
                unchanged.
              </Text>
              <FeatureChoice
                label="Move from"
                value={source}
                options={budget.allocations
                  .filter((row) => row.id !== target?.id)
                  .map((row) => ({
                    id: row.id,
                    name: `${row.name} · available ${summary.categories.find((item) => item.id === row.id)?.remaining ?? 0}`,
                  }))}
                onChange={setSource}
              />
            </>
          )}
          <FeatureField
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
          <CommonButton
            buttonText={
              operation.kind === "move" ? "Move money" : "Save allocation"
            }
            onPressFunc={submit}
          />
        </>
      )}
    </FeatureModal>
  );
}
