// Budget plans use canonical server category IDs. Server summaries own spending/rollover; no financial transactions are created here.
import api from "@/utils/api";
import { unpack, getDefaultChoices, getCatalog } from "./catalogService";
import { monthRange, validateBudget, type LocalBudget } from "@/utils/budget";
export interface BudgetCategory {
  categoryId: string;
  categoryName: string;
  plannedAmount: number;
  rolloverEnabled: boolean;
  rolloverAmount: number;
  alertThresholds: number[];
  effectiveBudget?: number;
  spent?: number;
  remaining?: number;
  percentageUsed?: number;
  status?: string;
}
export interface BudgetRecord {
  budgetId: string;
  userId: string;
  month: string;
  expectedIncome: number;
  categories: BudgetCategory[];
  preferences: { defaultAlertThresholds: number[] };
}
export interface BudgetSummary {
  hasBudget: boolean;
  month: string;
  budgetId: string | null;
  expectedIncome: number;
  plannedBudget: number;
  effectiveBudget: number;
  totalSpent: number;
  remaining: number;
  availableToBudget: number;
  percentageUsed: number;
  projectedSpend: number;
  safeDailySpend: number | null;
  daysRemaining: number;
  status: string;
  categories: BudgetCategory[];
  insight?: BudgetInsight;
}
export interface BudgetInsight {
  type?: string;
  title: string;
  message: string;
}
function numeric(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw Error("Invalid Budget amount.");
  return value;
}
export function budgetRecord(
  data: BudgetRecord,
  account: string,
  month?: string,
) {
  if (
    !data?.budgetId ||
    data.userId !== account ||
    !Array.isArray(data.categories) ||
    !Array.isArray(data.preferences?.defaultAlertThresholds) ||
    (month && data.month !== month)
  )
    throw Error("Invalid Budget response or owner.");
  monthRange(data.month);
  numeric(data.expectedIncome);
  for (const c of data.categories) {
    if (
      !c.categoryId ||
      !c.categoryName ||
      typeof c.rolloverEnabled !== "boolean" ||
      !Array.isArray(c.alertThresholds)
    )
      throw Error("Invalid Budget category.");
    numeric(c.plannedAmount);
    numeric(c.rolloverAmount);
  }
  return data;
}
export function budgetSummaryRecord(data: BudgetSummary, month: string) {
  if (
    !data ||
    typeof data.hasBudget !== "boolean" ||
    data.month !== month ||
    !Array.isArray(data.categories)
  )
    throw Error("Invalid Budget summary.");
  for (const key of [
    "expectedIncome",
    "plannedBudget",
    "effectiveBudget",
    "totalSpent",
    "remaining",
    "availableToBudget",
    "percentageUsed",
    "projectedSpend",
    "daysRemaining",
  ] as const)
    numeric(data[key]);
  if (data.safeDailySpend !== null) numeric(data.safeDailySpend);
  if (data.hasBudget && !data.budgetId) throw Error("Missing Budget ID.");
  for (const row of data.categories) {
    if (!row.categoryId || !row.categoryName)
      throw Error("Invalid Budget category.");
    for (const key of [
      "plannedAmount",
      "rolloverAmount",
      "effectiveBudget",
      "spent",
      "remaining",
      "percentageUsed",
    ] as const)
      numeric(row[key]);
  }
  return data;
}
export async function getBudget(
  month: string,
  account: string,
  signal?: AbortSignal,
) {
  monthRange(month);
  const d = unpack<BudgetRecord | null>(
    (await api.get(`/budgets/month/${month}`, { signal })).data,
  );
  return d === null ? null : budgetRecord(d, account, month);
}
export async function getBudgetSummary(month: string, signal?: AbortSignal) {
  monthRange(month);
  return budgetSummaryRecord(
    unpack((await api.get(`/budgets/month/${month}/summary`, { signal })).data),
    month,
  );
}
export async function getBudgetInsight(month: string, signal?: AbortSignal) {
  monthRange(month);
  const d = unpack<BudgetInsight>(
    (await api.get(`/budgets/month/${month}/insights`, { signal })).data,
  );
  if (typeof d?.title !== "string" || typeof d.message !== "string")
    throw Error("Invalid Budget insight.");
  return d;
}
export function budgetDraft(row: BudgetRecord): LocalBudget {
  return {
    month: row.month,
    income: row.expectedIncome,
    allocations: row.categories.map((c) => ({
      id: c.categoryId,
      name: c.categoryName,
      amount: c.plannedAmount,
      rollover: c.rolloverEnabled,
      thresholds: [...c.alertThresholds],
    })),
    thresholds: [...row.preferences.defaultAlertThresholds],
  };
}
export function budgetPayload(draft: LocalBudget) {
  validateBudget(draft);
  return {
    month: draft.month,
    expectedIncome: draft.income,
    categories: draft.allocations.map((c) => ({
      categoryId: c.id,
      categoryName: c.name,
      plannedAmount: c.amount,
      rolloverEnabled: c.rollover,
      alertThresholds: c.thresholds ?? draft.thresholds,
    })),
    preferences: { defaultAlertThresholds: draft.thresholds },
  };
}
export type BudgetWrite =
  | { kind: "create"; draft: LocalBudget }
  | {
      kind: "update";
      id: string;
      patch: Partial<
        Pick<BudgetRecord, "expectedIncome" | "categories" | "preferences">
      >;
    }
  | {
      kind: "category";
      id: string;
      categoryId: string;
      patch: Partial<
        Pick<
          BudgetCategory,
          "plannedAmount" | "rolloverEnabled" | "alertThresholds"
        >
      >;
    }
  | { kind: "copy"; id: string }
  | {
      kind: "move";
      id: string;
      sourceCategoryId: string;
      destinationCategoryId: string;
      amount: number;
    };
export async function writeBudget(
  input: BudgetWrite,
  account: string,
  ensureCurrent: () => void = () => {},
) {
  // Static artwork IDs are not backend subCategoryIds. Resolve the current catalog before allocating them.
  if (
    input.kind === "create" ||
    (input.kind === "update" && input.patch.categories)
  ) {
    const [defaults, custom] = await Promise.all([
      getDefaultChoices("Expense"),
      getCatalog(),
    ]);
    const choices = [
      ...defaults.map((c) => ({ id: c.subCategoryId, name: c.name })),
      ...custom.filter((c) => c.type === "Expense"),
    ];
    const resolve = (id: string, name: string) => {
      const match =
        choices.find((c) => c.id === id) ||
        choices.find(
          (c) => c.name.trim().toLowerCase() === name.trim().toLowerCase(),
        );
      if (!match)
        throw Error("This Expense category is no longer available: " + name);
      return match.id;
    };
    if (input.kind === "create")
      input = {
        ...input,
        draft: {
          ...input.draft,
          allocations: input.draft.allocations.map((c) => ({
            ...c,
            id: resolve(c.id, c.name),
          })),
        },
      };
    else
      input = {
        ...input,
        patch: {
          ...input.patch,
          categories: input.patch.categories!.map((c) => ({
            ...c,
            categoryId: resolve(c.categoryId, c.categoryName),
          })),
        },
      };
  }
  // Catalog reads can outlive a session switch. Recheck immediately before the write, not only after it returns.
  ensureCurrent();
  const id = input.kind === "create" ? "" : encodeURIComponent(input.id);
  const response =
    input.kind === "create"
      ? await api.post("/budgets", budgetPayload(input.draft))
      : input.kind === "update"
        ? await api.patch(`/budgets/${id}`, input.patch)
        : input.kind === "category"
          ? await api.patch(
              `/budgets/${id}/categories/${encodeURIComponent(input.categoryId)}`,
              input.patch,
            )
          : input.kind === "copy"
            ? await api.post(`/budgets/${id}/copy-previous`, {})
            : await api.post(`/budgets/${id}/move-money`, {
                sourceCategoryId: input.sourceCategoryId,
                destinationCategoryId: input.destinationCategoryId,
                amount: input.amount,
              });
  return budgetRecord(unpack(response.data), account);
}
