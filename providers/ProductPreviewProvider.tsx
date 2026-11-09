// Owns session-only Products and optional links to separately stored Expenses.
import { useExpensePreview } from "@/hooks/useExpensePreview";
import type { ProductEntry, ProductSubmission } from "@/types/Product";
import { createProductSnapshot, productToExpenseDraft } from "@/utils/product";
import { hasCustomAlertErrors, validateCustomAlertDraft } from "@/utils/alert";
import { validateProductDraft } from "@/utils/validators/productValidator";
import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ProductPreviewValue {
  entries: ProductEntry[];
  addProduct: (input: ProductSubmission) => string;
  deleteProduct: (id: string) => void;
}

export const ProductPreviewContext = createContext<
  ProductPreviewValue | undefined
>(undefined);

export function ProductPreviewProvider({ children }: { children: ReactNode }) {
  const { addExpense } = useExpensePreview();
  const [entries, setEntries] = useState<ProductEntry[]>([]);
  const nextId = useRef(1);

  const addProduct = useCallback(
    (input: ProductSubmission) => {
      if (Object.keys(validateProductDraft(input.draft)).length) {
        throw new Error("Please review the required Product fields.");
      }

      if (
        input.alert.kind === "custom" &&
        (!input.alert.custom ||
          hasCustomAlertErrors(validateCustomAlertDraft(input.alert.custom)))
      ) {
        throw new Error(
          "Please review your reminder dates, times and channels.",
        );
      }

      const id = `product-preview-${nextId.current++}`;
      const entry = createProductSnapshot(id, input);

      if (input.draft.addToExpense) {
        entry.linkedExpenseId = addExpense(
          productToExpenseDraft(input.draft, id),
          { kind: null },
        );
      }

      setEntries((current) => [entry, ...current]);
      return id;
    },
    [addExpense],
  );

  const deleteProduct = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const value = useMemo(
    () => ({ entries, addProduct, deleteProduct }),
    [entries, addProduct, deleteProduct],
  );

  return (
    <ProductPreviewContext.Provider value={value}>
      {children}
    </ProductPreviewContext.Provider>
  );
}
