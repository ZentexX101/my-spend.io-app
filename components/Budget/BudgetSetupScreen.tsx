import { useAuth } from "@/providers/AuthContexProvider";
import { usePreventRemove } from "@react-navigation/native";
import { useBudgetMonth } from "@/hooks/useBudgetData";
import { budgetDraft } from "@/api/apis/budgetService";
import {
  budgetHistoryAverage,
  budgetSuggestions,
  friendlyBudgetAmount,
  fitBudgetAmounts,
} from "@/utils/budgetSuggestions";
// Three small setup steps; the saved month changes only at the final local Save.
import { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter, useNavigation } from "expo-router";
import FeaturePage from "@/components/ui/FeaturePage";
import { FeatureField } from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useCatalogOptions, useCatalog } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useBudget } from "@/providers/BudgetProvider";
import { monthKey, monthRange, parseMoney, roundMoney } from "@/utils/budget";
import { useAlertDialog } from "@/hooks/useAlertDialog";

function BudgetSetupForm({
  month,
  originalRecord,
}: {
  month: string;
  originalRecord: import("@/api/apis/budgetService").BudgetRecord | null;
}) {
  const router = useRouter();
  const { save, busy } = useBudget();
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const { lock } = useCatalog();
  const [base] = useState(originalRecord);
  const original = useMemo(
    () => (base ? budgetDraft(base) : undefined),
    [base],
  );
  const options = useMemo(
    () => [
      ...categories.map((c) => ({
        ...c,
        id:
          original?.allocations.find(
            (r) => r.name.toLowerCase() === c.name.toLowerCase(),
          )?.id ?? c.id,
      })),
      ...(
        original?.allocations.filter(
          (row) =>
            !categories.some(
              (item) => item.name.toLowerCase() === row.name.toLowerCase(),
            ),
        ) ?? []
      ).map((row) => ({ id: row.id, name: row.name })),
    ],
    [categories, original],
  );
  const {
    entries,
    loading: expenseLoading,
    error: expenseError,
  } = useExpensePreview();
  const {
    entries: incomes,
    loading: incomeLoading,
    error: incomeError,
  } = useIncomePreview();
  const { showError, showInfo, showConfirm } = useAlertDialog();
  const [step, setStep] = useState(0);
  const [income, setIncome] = useState(original ? String(original.income) : "");
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      original?.allocations.map((row) => [row.id, String(row.amount)]) ?? [],
    ),
  );
  const [thresholds, setThresholds] = useState(
    original?.thresholds ?? [80, 100],
  );
  const [rolloverChanged, setRolloverChanged] = useState(false);
  const [rollover, setRollover] = useState(
    original?.allocations.some((row) => row.rollover) ?? false,
  );
  useEffect(() => {
    if (income.trim() && Number.isFinite(Number(income)) && Number(income) >= 0)
      setAmounts((current) => fitBudgetAmounts(current, Number(income)));
  }, [income]);
  const saving = useRef(false),
    suggestionApplied = useRef(false);
  useEffect(() => {
    if (
      !base &&
      !incomeLoading &&
      !incomeError &&
      !suggestionApplied.current &&
      income === ""
    ) {
      const suggestion = friendlyBudgetAmount(
        budgetHistoryAverage(incomes, month),
      );
      if (suggestion > 0) {
        suggestionApplied.current = true;
        setIncome(String(suggestion));
      }
    }
  }, [base, incomeLoading, incomeError, income, incomes, month]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const dirty =
    income !== (original ? String(original.income) : "") ||
    JSON.stringify(amounts) !==
      JSON.stringify(
        Object.fromEntries(
          original?.allocations.map((r) => [r.id, String(r.amount)]) ?? [],
        ),
      ) ||
    rolloverChanged ||
    JSON.stringify(thresholds) !==
      JSON.stringify(original?.thresholds ?? [80, 100]);
  const navigation = useNavigation();
  usePreventRemove(!saved && (busy || dirty), ({ data }) => {
    if (busy) return;
    showConfirm(
      "Discard unsaved Budget changes?",
      () => navigation.dispatch(data.action),
      "Discard changes",
    );
  });
  useEffect(() => {
    if (saved) router.back();
  }, [saved, router]);
  const validate = () => {
    const expected = parseMoney(income);
    const allocations = options.map((row) => ({
      id: row.id,
      name: row.name,
      amount: parseMoney(amounts[row.id] || "0"),
      thresholds:
        original?.allocations.find((item) => item.id === row.id)?.thresholds ??
        thresholds,
      rollover: rolloverChanged
        ? rollover
        : (original?.allocations.find((item) => item.id === row.id)?.rollover ??
          rollover),
    }));
    if (
      roundMoney(allocations.reduce((sum, row) => sum + row.amount, 0)) >
      expected
    )
      throw Error(
        "Allocated categories exceed expected income. Adjust the amounts first.",
      );
    return {
      month,
      income: expected,
      allocations: allocations.filter(
        (row) =>
          row.amount > 0 ||
          row.rollover ||
          !!original?.allocations.some((c) => c.id === row.id),
      ),
      thresholds: [...thresholds],
    };
  };
  const next = () => {
    try {
      if (step === 0) parseMoney(income);
      if (step === 1) validate();
      setError("");
      setStep(step + 1);
    } catch (failure) {
      setError((failure as Error).message);
    }
  };
  const suggestions = () => {
    try {
      if (expenseLoading || expenseError)
        throw Error(
          "Expense history is unavailable. Retry Expense loading or enter allocations manually.",
        );
      const expected = parseMoney(income);
      const averages = options.map((row) => ({
        id: row.id,
        amount: budgetHistoryAverage(
          entries.filter((e) => e.category.name === row.name),
          month,
        ),
      }));
      if (!averages.some((row) => row.amount > 0))
        return showInfo(
          "No spending history in the previous three months. Enter allocations manually.",
        );
      setAmounts(budgetSuggestions(averages, expected));
      showInfo(
        "Website history suggestions applied to the draft. Review before saving.",
      );
    } catch (e) {
      showError((e as Error).message);
    }
  };
  return (
    <FeaturePage
      title={`${original ? "Edit" : "Create"} Budget · ${month}`}
      action={
        <View className="gap-2">
          {step > 0 && (
            <CommonButton
              variant="secondary"
              buttonText="Previous step"
              onPressFunc={() => {
                setStep(step - 1);
                setError("");
              }}
            />
          )}
          <CommonButton
            disabledCondition1={busy}
            buttonText={busy ? "Saving..." : step < 2 ? "Next" : "Save budget"}
            onPressFunc={
              step < 2
                ? next
                : async () => {
                    if (saving.current) return;
                    try {
                      const budget = validate();
                      saving.current = true;
                      await save(budget, base);
                      budget.allocations.forEach((row) => {
                        if (row.amount) lock("Expense", row.name);
                      });
                      saving.current = true;
                      setSaved(true);
                    } catch (failure) {
                      setError((failure as Error).message);
                    } finally {
                      saving.current = false;
                    }
                  }
            }
          />
        </View>
      }
    >
      <Text className="font-PlusJakartaSans-SemiBold text-sm">
        Step {step + 1} of 3 ·{" "}
        {["Expected income", "Category allocations", "Preferences"][step]}
      </Text>
      {!!error && (
        <Text
          accessibilityRole="alert"
          className="text-sm text-validationError"
        >
          {error}
        </Text>
      )}
      {step === 0 ? (
        <>
          <FeatureField
            label="Expected income"
            keyboardType="decimal-pad"
            value={income}
            onChangeText={(value) => {
              setIncome(value);
              setError("");
            }}
          />
          <CommonButton
            variant="secondary"
            buttonText="Use previous 3-month income average"
            onPressFunc={() => {
              if (incomeLoading || incomeError)
                return showInfo(
                  "Income history is unavailable. Retry loading or enter income manually.",
                );
              const average = budgetHistoryAverage(incomes, month);
              if (!average)
                return showInfo("No recorded income history for that period.");
              setIncome(String(friendlyBudgetAmount(average)));
            }}
          />
        </>
      ) : step === 1 ? (
        <>
          <Text className="text-xs text-primaryGray">
            Expected income {income}. Allocate up to that amount; zero leaves a
            category unallocated.
          </Text>
          <CommonButton
            variant="secondary"
            buttonText="Suggest from recent local spending"
            onPressFunc={suggestions}
          />
          <CommonButton
            variant="secondary"
            buttonText="AI suggestions (API pending)"
            onPressFunc={() =>
              showInfo(
                "The Budget AI service will be connected in checkpoint 7O.",
              )
            }
          />
          {options.map((row) => (
            <FeatureField
              key={row.id}
              label={row.name}
              keyboardType="decimal-pad"
              value={amounts[row.id] ?? ""}
              placeholder="0"
              onChangeText={(value) => {
                setAmounts((current) => ({ ...current, [row.id]: value }));
                setError("");
              }}
            />
          ))}
        </>
      ) : (
        <>
          <ScalePressable
            accessibilityRole="switch"
            accessibilityState={{ checked: rollover }}
            onPress={() => {
              setRolloverChanged(true);
              setRollover(!rollover);
            }}
            className="min-h-12 justify-center rounded bg-inputField px-3"
          >
            <Text>Rollover preference: {rollover ? "On" : "Off"}</Text>
          </ScalePressable>
          <Text className="text-xs text-primaryGray">
            Rollover is calculated by the server. No money is transferred.
          </Text>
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
                preference
              </Text>
            </ScalePressable>
          ))}
          <Text className="text-xs text-primaryGray">
            Preferences save to your Budget; delivery is not implemented here.
          </Text>
        </>
      )}
    </FeaturePage>
  );
}

// Wait for the exact month before initializing a private form; refetch never replaces a dirty draft.
export default function BudgetSetupScreen() {
  const { month: input } = useLocalSearchParams<{ month?: string }>();
  let month = monthKey();
  try {
    if (input) {
      monthRange(input);
      month = input;
    }
  } catch {}
  const { user } = useAuth();
  const query = useBudgetMonth(month);
  return query.data === undefined ? (
    <FeaturePage title="Budget setup">
      {query.isError ? (
        <CommonButton
          buttonText="Retry Budget"
          onPressFunc={() => void query.refetch()}
        />
      ) : (
        <View
          accessibilityLabel="Loading Budget"
          className="h-32 rounded-xl bg-inputField"
        />
      )}
    </FeaturePage>
  ) : (
    <BudgetSetupForm
      key={user?.userId + ":" + month}
      month={month}
      originalRecord={query.data}
    />
  );
}
