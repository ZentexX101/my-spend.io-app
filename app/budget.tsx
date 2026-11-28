import BudgetEntry from "@/components/Budget/BudgetEntry";
// Defer module evaluation until the entry shell has painted.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const loadBudget = () => require("@/components/Budget/BudgetScreen").default;
export default function Budget() {
  return <BudgetEntry load={loadBudget} />;
}
