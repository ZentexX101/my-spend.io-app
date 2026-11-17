// Session-only monthly plans; actual spending is always derived from ExpensePreviewProvider.
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { copyBudget, validateBudget, type LocalBudget } from "@/utils/budget";
import { useCatalog } from "@/providers/CatalogProvider";
type BudgetState = {
  budgets: Record<string, LocalBudget>;
  save: (budget: LocalBudget) => void;
};
const BudgetContext = createContext<BudgetState | null>(null);
export function BudgetProvider({ children }: { children: ReactNode }) {
  const [budgets, setBudgets] = useState<Record<string, LocalBudget>>({});
  const { lock } = useCatalog();
  const value = useMemo(
    () => ({
      budgets,
      save(budget: LocalBudget) {
        validateBudget(budget);
        const snapshot = copyBudget(budget, budget.month);
        snapshot.allocations.forEach((row) => {
          if (row.amount > 0) lock("Expense", row.name);
        });
        setBudgets((current) => ({ ...current, [snapshot.month]: snapshot }));
      },
    }),
    [budgets, lock],
  );
  return (
    <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>
  );
}
export function useBudget() {
  const value = useContext(BudgetContext);
  if (!value) throw Error("BudgetProvider is required.");
  return value;
}
