import type { AiObject } from "./assistantData";
// Agent values must map to the interview's canonical categories, not invented category IDs.
export function applyAiBudgetPlan(
  plan: AiObject,
  categories: { categoryId: string; localId: string }[],
  fallbackIncome: number,
) {
  const income = plan.recommendedExpectedIncome ?? fallbackIncome;
  if (
    typeof income !== "number" ||
    !Number.isFinite(income) ||
    income < 0 ||
    !Array.isArray(plan.categories)
  )
    throw Error("The AI plan has invalid amounts.");
  const amounts: Record<string, string> = {};
  const seen = new Set<string>();
  for (const row of plan.categories) {
    const category = categories.find((c) => c.categoryId === row.categoryId);
    if (
      !category ||
      seen.has(row.categoryId) ||
      typeof row.plannedAmount !== "number" ||
      !Number.isFinite(row.plannedAmount) ||
      row.plannedAmount < 0
    )
      throw Error("The AI plan contains an invalid or unavailable category.");
    seen.add(row.categoryId);
    amounts[category.localId] = String(row.plannedAmount);
  }
  return { income: String(income), amounts };
}
