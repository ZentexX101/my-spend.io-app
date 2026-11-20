// Website history rules: average only months containing matching records, round friendly, then fit to planned income.
import { roundMoney, shiftMonth } from "./budget";
export const friendlyBudgetAmount = (value: number) =>
  !value
    ? 0
    : value < 1000
      ? Math.ceil(value / 100) * 100
      : value < 10000
        ? Math.ceil(value / 500) * 500
        : Math.ceil(value / 2500) * 2500;
export function budgetHistoryAverage(
  entries: { date: string; amount: number }[],
  month: string,
) {
  const months = [1, 2, 3].map((n) => shiftMonth(month, -n));
  const sums = new Map<string, number>();
  for (const row of entries) {
    const key = row.date.slice(0, 7);
    if (months.includes(key)) sums.set(key, (sums.get(key) || 0) + row.amount);
  }
  return sums.size
    ? roundMoney([...sums.values()].reduce((a, b) => a + b, 0) / sums.size)
    : 0;
}
export function budgetSuggestions(
  rows: { id: string; amount: number }[],
  income: number,
) {
  const raw = rows.map((row) => ({
      ...row,
      amount: friendlyBudgetAmount(row.amount),
    })),
    total = raw.reduce((a, b) => a + b.amount, 0);
  let remaining = roundMoney(income);
  return Object.fromEntries(
    raw.map((row, i) => {
      const amount = !income
        ? 0
        : total <= income
          ? row.amount
          : i === raw.length - 1
            ? remaining
            : Math.max(
                0,
                Math.min(remaining, roundMoney((row.amount / total) * income)),
              );
      remaining = roundMoney(remaining - amount);
      return [row.id, String(amount)];
    }),
  );
}
export function fitBudgetAmounts(
  amounts: Record<string, string>,
  income: number,
) {
  const entries = Object.entries(amounts),
    total = entries.reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
  if (total <= income) return amounts;
  let remaining = roundMoney(income);
  return Object.fromEntries(
    entries.map(([id, value], i) => {
      const amount =
        i === entries.length - 1
          ? remaining
          : Math.max(
              0,
              Math.min(
                remaining,
                roundMoney(((Number(value) || 0) / total) * income),
              ),
            );
      remaining = roundMoney(remaining - amount);
      return [id, String(amount)];
    }),
  );
}
