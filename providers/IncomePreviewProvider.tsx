import { useCatalogOptions } from "@/providers/CatalogProvider";
// Owns session-only Income records shared by Submit, Overview, Edit and Details.
import type { IncomeEntry } from "@/types/Income";
import type { IncomeDraft } from "@/types/Transaction";
import { INCOME_SOURCE_OPTIONS as DEFAULT_INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
import { applyIncomeDraft } from "@/utils/income";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";
import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface IncomePreviewContextValue {
  entries: IncomeEntry[];
  addIncome: (draft: IncomeDraft) => string;
  updateIncome: (id: string, draft: IncomeDraft) => void;
  deleteIncome: (id: string) => void;
}

export const IncomePreviewContext = createContext<
  IncomePreviewContextValue | undefined
>(undefined);

export function IncomePreviewProvider({ children }: { children: ReactNode }) {
  const INCOME_SOURCE_OPTIONS = useCatalogOptions("Income", DEFAULT_INCOME_SOURCE_OPTIONS);
  const [entries, setEntries] = useState<IncomeEntry[]>([]);
  const nextId = useRef(1);

  const addIncome = useCallback((draft: IncomeDraft) => {
    // Do not create a record or show success for an invalid draft.
    if (Object.keys(validateIncomeDraft(draft)).length > 0) {
      throw new Error(
        "Check the Income amount, date and source before saving.",
      );
    }

    const id = `income-preview-${nextId.current++}`;
    const base: IncomeEntry = {
      id,
      amount: 0,
      date: "",
      source: { id: "", name: "" },
      paymentMethod: "",
      notes: "",
    };

    const entry = applyIncomeDraft(base, draft, INCOME_SOURCE_OPTIONS);

    setEntries((current) => [
      { ...entry, source: { ...entry.source } },
      ...current,
    ]);

    return id;
  }, [INCOME_SOURCE_OPTIONS]);

  const updateIncome = useCallback((id: string, draft: IncomeDraft) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.id === id
          ? applyIncomeDraft(entry, draft, INCOME_SOURCE_OPTIONS)
          : entry,
      ),
    );
  }, [INCOME_SOURCE_OPTIONS]);

  const deleteIncome = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const value = useMemo(
    () => ({ entries, addIncome, updateIncome, deleteIncome }),
    [entries, addIncome, updateIncome, deleteIncome],
  );

  return (
    <IncomePreviewContext.Provider value={value}>
      {children}
    </IncomePreviewContext.Provider>
  );
}
