// Three small setup steps; the saved month changes only at the final local Save.
import { useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import FeaturePage, { LocalNotice } from "@/components/ui/FeaturePage";
import { FeatureField } from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useCatalogOptions, useCatalog } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useBudget } from "@/providers/BudgetProvider";
import {
  monthKey,
  monthRange,
  parseMoney,
  roundMoney,
  shiftMonth,
} from "@/utils/budget";
import { useAlertDialog } from "@/hooks/useAlertDialog";

export default function BudgetSetupScreen() {
  const { month: input } = useLocalSearchParams<{ month?: string }>();
  const router = useRouter();
  const { budgets, save } = useBudget();
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const { lock } = useCatalog();
  const month = (() => {
    try {
      if (input) {
        monthRange(input);
        return input;
      }
    } catch {}
    return monthKey();
  })();
  const original = budgets[month];
  const options = useMemo(
    () => [
      ...categories,
      ...(
        original?.allocations.filter(
          (row) => !categories.some((item) => item.id === row.id),
        ) ?? []
      ).map((row) => ({ id: row.id, name: row.name })),
    ],
    [categories, original],
  );
  const { entries } = useExpensePreview();
  const { entries: incomes } = useIncomePreview();
  const { showError, showInfo } = useAlertDialog();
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
  const saving = useRef(false);
  const [error, setError] = useState("");
  const validate = () => {
    const expected = parseMoney(income, true);
    const allocations = options.map((row) => ({
      id: row.id,
      name: row.name,
      amount: parseMoney(amounts[row.id] || "0"),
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
      allocations: allocations.filter((row) => row.amount > 0 || row.rollover),
      thresholds: [...thresholds],
    };
  };
  const next = () => {
    try {
      if (step === 0) parseMoney(income, true);
      if (step === 1) validate();
      setError("");
      setStep(step + 1);
    } catch (failure) {
      setError((failure as Error).message);
    }
  };
  const suggestions = () => {
    try {
      const expected = parseMoney(income, true);
      const first = monthRange(shiftMonth(month, -3)).startDate;
      const last = monthRange(shiftMonth(month, -1)).endDate;
      const sums = options.map((row) => ({
        id: row.id,
        amount: roundMoney(
          entries
            .filter(
              (item) =>
                item.date >= first &&
                item.date <= last &&
                (item.category.id === row.id ||
                  item.category.name === row.name),
            )
            .reduce((sum, item) => sum + item.amount, 0) / 3,
        ),
      }));
      const total = sums.reduce((sum, row) => sum + row.amount, 0);
      if (!total)
        return showInfo(
          "No spending history in the previous three months. Enter allocations manually.",
        );
      const limit = Math.round(expected * 100);
      let left = limit;
      const positive = sums.filter((row) => row.amount > 0);
      const suggested = Object.fromEntries(sums.map((row) => [row.id, "0"]));
      positive.forEach((row, index) => {
        const cents =
          total > expected
            ? index === positive.length - 1
              ? left
              : Math.min(left, Math.round((row.amount / total) * limit))
            : Math.round(row.amount * 100);
        left -= cents;
        suggested[row.id] = String(cents / 100);
      });
      setAmounts(suggested);
      showInfo(
        total > expected
          ? "Previous three-month averages were proportionally fitted to expected income. Review before saving."
          : "Previous three-month average spending applied. Review before saving.",
        "Local suggestions",
      );
    } catch (failure) {
      showError((failure as Error).message);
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
            buttonText={step < 2 ? "Next" : "Save local budget"}
            onPressFunc={
              step < 2
                ? next
                : () => {
                    if (saving.current) return;
                    try {
                      const budget = validate();
                      save(budget);
                      budget.allocations.forEach((row) => {
                        if (row.amount) lock("Expense", row.name);
                      });
                      saving.current = true;
                      router.back();
                    } catch (failure) {
                      setError((failure as Error).message);
                    }
                  }
            }
          />
        </View>
      }
    >
      <LocalNotice />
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
              const first = monthRange(shiftMonth(month, -3)).startDate;
              const last = monthRange(shiftMonth(month, -1)).endDate;
              const recent = incomes.filter(
                (row) => row.date >= first && row.date <= last,
              );
              if (!recent.length)
                return showInfo("No recorded income history for that period.");
              setIncome(
                String(
                  roundMoney(
                    recent.reduce((sum, row) => sum + row.amount, 0) / 3,
                  ),
                ),
              );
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
                "The Budget AI service is not connected. Save a local budget to explore the clearly labelled AI design preview.",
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
            Carry calculations await the verified rule. No money is transferred.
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
            Preferences save locally; notifications are not delivered.
          </Text>
        </>
      )}
    </FeaturePage>
  );
}
