// Shares mutable, memory-only preview incomes across list, edit and details routes.
import type { IncomeEntry } from "@/types/Income";
import type { IncomeDraft } from "@/types/Transaction";
import { INCOME_PREVIEW_ENTRIES } from "@/utils/constants/income";
import { INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
import { applyIncomeDraft } from "@/utils/income";
import {
  createContext,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface IncomePreviewContextValue {
  entries: IncomeEntry[];
  updateIncome: (id: string, draft: IncomeDraft) => void;
  deleteIncome: (id: string) => void;
}

export const IncomePreviewContext = createContext<
  IncomePreviewContextValue | undefined
>(undefined);

export function IncomePreviewProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<IncomeEntry[]>(() =>
    INCOME_PREVIEW_ENTRIES.map((entry) => ({
      ...entry,
      source: { ...entry.source },
    })),
  );
  const updateIncome = useCallback((id: string, draft: IncomeDraft) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.id === id
          ? applyIncomeDraft(entry, draft, INCOME_SOURCE_OPTIONS)
          : entry,
      ),
    );
  }, []);
  const deleteIncome = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);
  const value = useMemo(
    () => ({ entries, updateIncome, deleteIncome }),
    [entries, updateIncome, deleteIncome],
  );
  return (
    <IncomePreviewContext.Provider value={value}>
      {children}
    </IncomePreviewContext.Provider>
  );
}
