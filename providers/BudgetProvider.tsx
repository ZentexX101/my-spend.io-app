// One mutation coordinator; confirmed data belongs to account/month TanStack cache, never an independent local budget store.
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthContexProvider";
import { useCatalog } from "./CatalogProvider";
import {
  writeBudget,
  getBudget,
  budgetPayload,
  type BudgetRecord,
  type BudgetWrite,
} from "@/api/apis/budgetService";
import type { LocalBudget } from "@/utils/budget";
import { getErrorMessage } from "@/utils/errrorHandler";
type State = {
  busy: boolean;
  save: (
    draft: LocalBudget,
    original?: BudgetRecord | null,
  ) => Promise<BudgetRecord>;
  write: (input: BudgetWrite, month: string) => Promise<BudgetRecord>;
};
const Context = createContext<State | null>(null);
export function BudgetProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth(),
    client = useQueryClient(),
    { lock } = useCatalog(),
    account = user?.userId,
    owner = useRef(account);
  owner.current = account;
  const pending = useRef(false),
    uncertain = useRef(new Set<string>()),
    [busy, setBusy] = useState(false);
  const mutation = useMutation({
    mutationFn: (input: BudgetWrite) =>
      writeBudget(input, account!, () => {
        if (owner.current !== account) throw Error("Your account has changed.");
      }),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const write = async (input: BudgetWrite, month: string) => {
    if (pending.current) throw Error("A Budget change is already being saved.");
    if (!account) throw Error("Please sign in.");
    const key = account + ":" + month;
    if (uncertain.current.has(key))
      throw Error(
        "A previous change has an unconfirmed result. Refresh and verify the Budget before making further changes; do not repeat the transfer.",
      );
    pending.current = true;
    setBusy(true);
    try {
      const row = await mutation.mutateAsync(input);
      if (owner.current !== account) throw Error("Your account has changed.");
      if (row.month !== month) throw Error("Unexpected Budget month.");
      client.setQueryData(["budgets", account, month, "detail"], row);
      row.categories.forEach((c) => lock("Expense", c.categoryName));
      return row;
    } catch (error) {
      if (owner.current === account) {
        // Non-idempotent moves/copy/create must not be replayed after an unknown transport result.
        const status = (error as { response?: { status?: number } })?.response
          ?.status;
        if (!status || status >= 500) {
          uncertain.current.add(key);
          const verified = await getBudget(month, account).catch(
            () => undefined,
          );
          if (verified !== undefined && owner.current === account)
            client.setQueryData(
              ["budgets", account, month, "detail"],
              verified,
            );
          throw Error(
            "The save result is unconfirmed. Current server Budget was refreshed where available. Verify it before repeating any action. " +
              getErrorMessage(error),
          );
        }
      }
      throw error;
    } finally {
      pending.current = false;
      setBusy(false);
      mutation.reset();
      if (owner.current === account)
        void client.invalidateQueries({ queryKey: ["budgets", account] });
    }
  };
  const save = (draft: LocalBudget, original?: BudgetRecord | null) => {
    if (!original) return write({ kind: "create", draft }, draft.month);
    const body = budgetPayload(draft);
    const patch: Partial<
      Pick<BudgetRecord, "expectedIncome" | "categories" | "preferences">
    > = {};
    if (body.expectedIncome !== original.expectedIncome)
      patch.expectedIncome = body.expectedIncome;
    if (
      JSON.stringify(body.categories) !==
      JSON.stringify(
        original.categories.map(
          ({
            categoryId,
            categoryName,
            plannedAmount,
            rolloverEnabled,
            alertThresholds,
          }) => ({
            categoryId,
            categoryName,
            plannedAmount,
            rolloverEnabled,
            alertThresholds,
          }),
        ),
      )
    )
      patch.categories = body.categories as BudgetRecord["categories"];
    if (
      JSON.stringify(body.preferences) !== JSON.stringify(original.preferences)
    )
      patch.preferences = body.preferences;
    return Object.keys(patch).length
      ? write({ kind: "update", id: original.budgetId, patch }, draft.month)
      : Promise.resolve(original);
  };
  return (
    <Context.Provider value={{ busy, save, write }}>
      {children}
    </Context.Provider>
  );
}
export function useBudget() {
  const value = useContext(Context);
  if (!value) throw Error("BudgetProvider is required.");
  return value;
}
