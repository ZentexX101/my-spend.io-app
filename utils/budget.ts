// Month-based local planning math; allocations never create or move financial transactions.
export type BudgetAllocation = {
  id: string;
  name: string;
  amount: number;
  rollover: boolean;
  thresholds?: number[];
};
export type LocalBudget = {
  month: string;
  income: number;
  allocations: BudgetAllocation[];
  thresholds: number[];
};
export const roundMoney = (amount: number) =>
  Math.round((amount + Number.EPSILON) * 100) / 100;
export function parseMoney(value: string, positive = false) {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()))
    throw Error("Enter a valid amount with at most two decimal places.");
  const amount = Number(value);
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    (positive && amount <= 0) ||
    !Number.isSafeInteger(Math.round(amount * 100))
  )
    throw Error("Enter a valid amount.");
  return roundMoney(amount);
}
export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
export function monthRange(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw Error("Choose a valid month.");
  const [year, index] = month.split("-").map(Number);
  if (year < 1900 || year > 2200)
    throw Error("Month is outside the supported range.");
  return {
    startDate: `${month}-01`,
    endDate: `${month}-${new Date(year, index, 0).getDate()}`,
  };
}
export function shiftMonth(month: string, offset: number) {
  monthRange(month);
  const [year, index] = month.split("-").map(Number);
  const next = monthKey(new Date(year, index - 1 + offset, 1));
  monthRange(next);
  return next;
}
export const budgetTotal = (budget: LocalBudget) =>
  roundMoney(budget.allocations.reduce((sum, row) => sum + row.amount, 0));
export function validateBudget(budget: LocalBudget) {
  monthRange(budget.month);
  parseMoney(String(budget.income));
  const ids = new Set<string>();
  for (const row of budget.allocations) {
    if (!row.id || !row.name.trim() || ids.has(row.id))
      throw Error("Choose unique valid categories.");
    ids.add(row.id);
    parseMoney(String(row.amount));
  }
  if (budgetTotal(budget) > budget.income)
    throw Error("Category allocations exceed expected income.");
  if (budget.thresholds.some((value) => value !== 80 && value !== 100))
    throw Error("Choose supported alert thresholds.");
}
type Spending = {
  amount: number;
  date: string;
  category: { id: string; name: string };
};
export function budgetSummary(
  budget: LocalBudget,
  expenses: Spending[],
  today = new Date(),
) {
  const range = monthRange(budget.month);
  const filtered = expenses.filter(
    (row) =>
      row.date >= range.startDate &&
      row.date <= range.endDate &&
      Number.isFinite(row.amount) &&
      row.amount > 0,
  );
  const categories = new Map(
    budget.allocations.map((row) => [row.id, { ...row, spent: 0 }]),
  );
  for (const expense of filtered) {
    const key = categories.has(expense.category.id)
      ? expense.category.id
      : ([...categories.values()].find(
          (row) => row.name === expense.category.name,
        )?.id ?? expense.category.id);
    const row = categories.get(key) ?? {
      ...expense.category,
      amount: 0,
      rollover: false,
      spent: 0,
    };
    categories.set(key, {
      ...row,
      spent: roundMoney(row.spent + expense.amount),
    });
  }
  const planned = budgetTotal(budget);
  const spent = roundMoney(filtered.reduce((sum, row) => sum + row.amount, 0));
  const days = Number(range.endDate.slice(-2));
  const projected =
    budget.month === monthKey(today)
      ? roundMoney((spent / today.getDate()) * days)
      : budget.month < monthKey(today)
        ? spent
        : 0;
  return {
    planned,
    spent,
    remaining: roundMoney(planned - spent),
    unallocated: roundMoney(budget.income - planned),
    projected,
    // Safe daily spend is server-derived in the reference; do not invent its rule.
    safeDaily: null as number | null,
    categories: [...categories.values()].map((row) => ({
      ...row,
      remaining: roundMoney(row.amount - row.spent),
      percent: row.amount > 0 ? roundMoney((row.spent / row.amount) * 100) : 0,
      status:
        row.amount <= 0
          ? row.spent > 0
            ? "Unbudgeted"
            : "Not started"
          : row.spent >= row.amount
            ? "Over budget"
            : row.spent >= row.amount * 0.8
              ? "Warning"
              : "On track",
    })),
  };
}
export function moveAllocation(
  budget: LocalBudget,
  from: string,
  to: string,
  amount: number,
  expenses: Spending[],
) {
  parseMoney(String(amount), true);
  if (from === to) throw Error("Choose two different categories.");
  const categories = budgetSummary(budget, expenses).categories;
  const source = categories.find((row) => row.id === from);
  const target = categories.find((row) => row.id === to);
  if (
    !source ||
    !target ||
    amount > Math.max(0, Math.min(source.amount, source.remaining))
  )
    throw Error("Not enough unspent allocation in the source category.");
  const next = {
    ...budget,
    allocations: [
      ...budget.allocations,
      ...(!budget.allocations.some((row) => row.id === to) && target
        ? [{ id: target.id, name: target.name, amount: 0, rollover: false }]
        : []),
    ].map((row) =>
      row.id === from
        ? { ...row, amount: roundMoney(row.amount - amount) }
        : row.id === to
          ? { ...row, amount: roundMoney(row.amount + amount) }
          : row,
    ),
  };
  validateBudget(next);
  return next;
}
export function copyBudget(budget: LocalBudget, month: string): LocalBudget {
  monthRange(month);
  return {
    ...budget,
    month,
    allocations: budget.allocations.map((row) => ({ ...row })),
    thresholds: [...budget.thresholds],
  };
}
export function formatLocalMoney(amount: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  }
}
