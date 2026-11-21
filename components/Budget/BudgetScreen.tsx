import LoadingPulse from "@/components/ui/LoadingPulse";
// Server Budget regions retain native shell/month controls; dialogs write only the field the user intended to change.
import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import FeaturePage from "@/components/ui/FeaturePage";
import {
  FeatureChoice,
  FeatureField,
  FeatureModal,
  ProgressBar,
} from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useBudget } from "@/providers/BudgetProvider";
import {
  useBudgetMonth,
  useBudgetSummary,
  useBudgetInsight,
} from "@/hooks/useBudgetData";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
import {
  formatLocalMoney,
  monthKey,
  monthRange,
  shiftMonth,
  parseMoney,
} from "@/utils/budget";
import { getErrorMessage } from "@/utils/errrorHandler";
import type { BudgetRecord } from "@/api/apis/budgetService";
type Operation = {
  kind: "income" | "category" | "move" | "settings";
  id?: string;
};
export default function BudgetScreen() {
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
  const detail = useBudgetMonth(month),
    query = useBudgetSummary(month),
    insight = useBudgetInsight(month),
    { write, busy } = useBudget(),
    { user } = useAuth(),
    navigate = useFeatureNavigation(),
    { showConfirm, showError } = useAlertDialog();
  const [operation, setOperation] = useState<Operation | null>(null),
    budget = detail.data,
    summary = query.data;
  const money = (v: number) => formatLocalMoney(v, user?.currency);
  const copy = () => {
    if (!budget) return;
    showConfirm(
      "Replace " +
        month +
        " with the immediately previous month’s plan? Actual spending is not copied.",
      () => {
        void write({ kind: "copy", id: budget.budgetId }, month).catch((e) =>
          showError(getErrorMessage(e)),
        );
      },
      "Copy previous budget",
    );
  };
  return (
    <FeaturePage title="Budget" refreshScopes={[["budgets", month, "detail"], ["budgets", month, "summary"], ["budgets", month, "insight"]]} refreshEnabled={!operation && !busy}>
      <View className="flex-row items-center justify-between gap-2">
        {[-1, 1].map((offset, i) => (
          <CommonButton
            key={offset}
            size="compact"
            variant="secondary"
            buttonText={i ? "Next month" : "Previous month"}
            disabledCondition1={busy}
            onPressFunc={() => {
              setOperation(null);
              try {
                setMonth(shiftMonth(month, offset));
              } catch (e) {
                showError(getErrorMessage(e));
              }
            }}
          />
        ))}
        <Text className="text-sm">{month}</Text>
      </View>
      {(detail.isError || query.isError) && (
        <CommonButton
          variant="secondary"
          buttonText="Could not refresh Budget. Retry"
          onPressFunc={() => {
            void detail.refetch();
            void query.refetch();
          }}
        />
      )}
      {summary === undefined ? (
        <LoadingPulse
          accessibilityLabel="Loading Budget"
          className="h-40 rounded-xl bg-inputField"
        />
      ) : !summary.hasBudget ? (
        <View className="gap-4 rounded-xl border border-inputFieldBorder p-4">
          <Text className="font-PlusJakartaSans-SemiBold text-lg">
            Plan your month
          </Text>
          <Text className="text-sm text-primaryGray">
            Set expected income and category limits. This does not add
            transactions.
          </Text>
          <CommonButton
            buttonText="Create budget"
            disabledCondition1={busy || detail.data === undefined}
            onPressFunc={() =>
              navigate({ pathname: "/budget-setup", params: { month } })
            }
          />
        </View>
      ) : (
        <>
          <View className="gap-3 rounded-xl bg-inputField p-4">
            {[
              ["Expected Income", summary.expectedIncome],
              ["Planned Budget", summary.plannedBudget],
              ["Effective Budget", summary.effectiveBudget],
              ["Total Spent", summary.totalSpent],
              ["Left to Spend", summary.remaining],
              ["Available to Budget", summary.availableToBudget],
            ].map(([label, value]) => (
              <View
                key={String(label)}
                className="flex-row justify-between gap-2"
              >
                <Text className="flex-1 text-xs text-primaryGray">{label}</Text>
                <Text className="text-sm text-primaryBlack">
                  {money(Number(value))}
                </Text>
              </View>
            ))}
          </View>
          <ProgressBar percent={summary.percentageUsed} />
          <Text className="text-xs text-primaryGray">
            {summary.status} · Projected spend: {money(summary.projectedSpend)}
            {summary.safeDailySpend !== null
              ? " · Safe daily spend: " + money(summary.safeDailySpend)
              : ""}
          </Text>
          {insight.data && (
            <View className="gap-2 rounded-xl bg-inputField p-3">
              <Text className="text-sm text-primaryBlack">
                {insight.data.title}
              </Text>
              <Text className="text-xs text-primaryGray">
                {insight.data.message}
              </Text>
            </View>
          )}
          {insight.isError && (
            <CommonButton
              variant="secondary"
              buttonText="Retry insight"
              onPressFunc={() => void insight.refetch()}
            />
          )}
          <View className="flex-row flex-wrap gap-2">
            {(
              [
                ["income", "Edit expected income"],
                ["settings", "Settings"],
              ] as const
            ).map(([kind, label]) => (
              <CommonButton
                key={kind}
                size="compact"
                variant="secondary"
                buttonText={label}
                disabledCondition1={busy || !budget}
                onPressFunc={() => setOperation({ kind })}
              />
            ))}
            <CommonButton
              size="compact"
              buttonText="Edit budget"
              disabledCondition1={busy || !budget}
              onPressFunc={() =>
                navigate({ pathname: "/budget-setup", params: { month } })
              }
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText={busy ? "Saving…" : "Copy previous"}
              disabledCondition1={busy || !budget}
              onPressFunc={copy}
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="AI Budget Builder"
              onPressFunc={() =>
                navigate({
                  pathname: "/budget-setup",
                  params: { month, assistant: "1" },
                })
              }
            />
          </View>
          <Text className="font-PlusJakartaSans-SemiBold text-base">
            Category budgets
          </Text>
          {summary.categories.map((row) => (
            <View
              key={row.categoryId}
              className="gap-3 rounded-xl border border-inputFieldBorder p-4"
            >
              <View className="flex-row justify-between">
                <Text className="flex-1 text-sm">{row.categoryName}</Text>
                <Text className="text-xs text-primaryGray">{row.status}</Text>
              </View>
              <Text className="text-xs text-primaryGray">
                Spent {money(row.spent!)} / {money(row.effectiveBudget!)} ·
                Remaining {money(row.remaining!)} · Rollover{" "}
                {money(row.rolloverAmount)}
              </Text>
              <ProgressBar percent={row.percentageUsed!} />
              <View className="flex-row flex-wrap gap-2">
                {(
                  [
                    ["category", "Edit"],
                    ["move", "Move money"],
                  ] as const
                ).map(([kind, label]) => (
                  <CommonButton
                    key={kind}
                    size="compact"
                    variant="secondary"
                    buttonText={label}
                    disabledCondition1={busy || !budget}
                    onPressFunc={() =>
                      setOperation({ kind, id: row.categoryId })
                    }
                  />
                ))}
                <CommonButton
                  size="compact"
                  variant="secondary"
                  buttonText="View spending"
                  onPressFunc={() =>
                    navigate({
                      pathname: "/expense",
                      params: {
                        budgetMonth: month,
                        budgetCategory: row.categoryName,
                      },
                    })
                  }
                />
              </View>
              <ScalePressable
                disabled={busy || !budget}
                accessibilityRole="switch"
                accessibilityState={{
                  checked: row.rolloverEnabled,
                  disabled: busy || !budget,
                }}
                onPress={() => {
                  if (budget)
                    void write(
                      {
                        kind: "category",
                        id: budget.budgetId,
                        categoryId: row.categoryId,
                        patch: { rolloverEnabled: !row.rolloverEnabled },
                      },
                      month,
                    ).catch((e) => showError(getErrorMessage(e)));
                }}
                className="min-h-11 justify-center"
              >
                <Text className="text-xs text-primaryGreen">
                  Rollover {row.rolloverEnabled ? "On" : "Off"}
                </Text>
              </ScalePressable>
            </View>
          ))}
        </>
      )}
      {operation && budget && (
        <BudgetOperation
          key={month + operation.kind + operation.id}
          budget={budget}
          operation={operation}
          onClose={() => {
            if (!busy) setOperation(null);
          }}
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
  budget: BudgetRecord;
  operation: Operation;
  onClose: () => void;
}) {
  const { write, busy } = useBudget(),
    { showError } = useAlertDialog(),
    target = budget.categories.find((c) => c.categoryId === operation.id);
  const [amount, setAmount] = useState(
      operation.kind === "income"
        ? String(budget.expectedIncome)
        : operation.kind === "move"
          ? ""
          : String(target?.plannedAmount ?? ""),
    ),
    [source, setSource] = useState(""),
    [thresholds, setThresholds] = useState([
      ...budget.preferences.defaultAlertThresholds,
    ]);
  const submit = async () => {
    try {
      if (operation.kind === "settings")
        await write(
          {
            kind: "update",
            id: budget.budgetId,
            patch: { preferences: { defaultAlertThresholds: thresholds } },
          },
          budget.month,
        );
      else if (operation.kind === "income")
        await write(
          {
            kind: "update",
            id: budget.budgetId,
            patch: { expectedIncome: parseMoney(amount) },
          },
          budget.month,
        );
      else if (operation.kind === "category")
        await write(
          {
            kind: "category",
            id: budget.budgetId,
            categoryId: operation.id!,
            patch: { plannedAmount: parseMoney(amount) },
          },
          budget.month,
        );
      else {
        const value = parseMoney(amount, true),
          from = budget.categories.find((c) => c.categoryId === source);
        if (
          !from ||
          !target ||
          source === target.categoryId ||
          value > from.plannedAmount
        )
          throw Error(
            "Choose different existing categories and an amount within the source planned allocation.",
          );
        await write(
          {
            kind: "move",
            id: budget.budgetId,
            sourceCategoryId: source,
            destinationCategoryId: target.categoryId,
            amount: value,
          },
          budget.month,
        );
      }
      onClose();
    } catch (e) {
      showError(getErrorMessage(e));
    }
  };
  return (
    <FeatureModal
      title={
        operation.kind === "move"
          ? "Move planned allocation"
          : operation.kind === "settings"
            ? "Budget settings"
            : operation.kind === "income"
              ? "Expected Income"
              : "Edit " + target?.categoryName
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {operation.kind === "settings" ? (
        <>
          {[80, 100].map((value) => (
            <ScalePressable
              key={value}
              disabled={busy}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: thresholds.includes(value) }}
              onPress={() =>
                setThresholds((current) =>
                  current.includes(value)
                    ? current.filter((v) => v !== value)
                    : [...current, value],
                )
              }
              className="min-h-12 justify-center rounded bg-inputField px-3"
            >
              <Text>
                {thresholds.includes(value) ? "✓" : "○"} {value}% alert
                preference
              </Text>
            </ScalePressable>
          ))}
          <Text className="text-xs text-primaryGray">
            Preferences do not establish notification delivery.
          </Text>
        </>
      ) : (
        <>
          {operation.kind === "move" && (
            <FeatureChoice
              label="Move from"
              value={source}
              options={budget.categories
                .filter((c) => c.categoryId !== operation.id)
                .map((c) => ({
                  id: c.categoryId,
                  name: c.categoryName + " (planned " + c.plannedAmount + ")",
                }))}
              onChange={setSource}
            />
          )}
          <FeatureField
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
        </>
      )}
      <CommonButton
        buttonText={busy ? "Saving…" : "Save"}
        disabledCondition1={busy}
        onPressFunc={() => void submit()}
      />
    </FeatureModal>
  );
}
