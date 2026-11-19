import { useCatalogOptions } from "@/providers/CatalogProvider";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
// Owns session-only Products and optional links to separately stored Expenses.
import { useExpensePreview } from "@/hooks/useExpensePreview";
import type { ProductEntry, ProductSubmission } from "@/types/Product";
import {
  applyProductEdit,
  createProductSnapshot,
  productToExpenseDraft,
} from "@/utils/product";
import { hasCustomAlertErrors, validateCustomAlertDraft } from "@/utils/alert";
import { validateProductDraft } from "@/utils/validators/productValidator";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";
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
  updateProduct: (
    id: string,
    input: ProductSubmission,
    preserveReminders?: boolean,
  ) => void;
  deleteProduct: (id: string) => void;
  changeReminder: (id: string, change: ReminderChange) => void;
}

export const ProductPreviewContext = createContext<
  ProductPreviewValue | undefined
>(undefined);

export function ProductPreviewProvider({ children }: { children: ReactNode }) {
  const catalogOptions = useCatalogOptions("Product", PRODUCT_CATEGORY_OPTIONS);
  const { addPreviewExpense: addExpense } = useExpensePreview();
  const [entries, setEntries] = useState<ProductEntry[]>([]);
  const nextId = useRef(1);
  const changeReminder = useCallback(
    (id: string, change: ReminderChange) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original) throw new Error("This Product is no longer available.");
      const alert = applyReminderChange(original.alert, change);
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, alert } : entry)),
      );
    },
    [entries],
  );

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
      entry.category =
        catalogOptions.find(
          (item) => item.name === input.draft.category.trim(),
        ) ?? entry.category;

      if (input.draft.addToExpense) {
        entry.linkedExpenseId = addExpense(
          productToExpenseDraft(input.draft, id),
          { kind: null },
        );
      }

      setEntries((current) => [entry, ...current]);
      return id;
    },
    [addExpense, catalogOptions],
  );

  const deleteProduct = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const updateProduct = useCallback(
    (id: string, input: ProductSubmission, preserveReminders = false) => {
      const original = entries.find((entry) => entry.id === id);
      if (!original) throw new Error("This Product is no longer available.");
      if (preserveReminders) input = { ...input, alert: original.alert };
      if (
        Object.keys(
          validateProductDraft(input.draft, { allowExpiredWarranty: true }),
        ).length
      ) {
        throw new Error("Please review the required Product fields.");
      }
      // Historical reminders can remain unchanged when editing an expired warranty.
      const unchangedCustom =
        original.alert.kind === "custom" &&
        JSON.stringify(original.alert.custom) ===
          JSON.stringify(input.alert.custom);
      if (
        input.alert.kind === "custom" &&
        (!input.alert.custom ||
          (!unchangedCustom &&
            hasCustomAlertErrors(validateCustomAlertDraft(input.alert.custom))))
      ) {
        throw new Error(
          "Please review your reminder dates, times and channels.",
        );
      }
      const updated = applyProductEdit(original, input);
      updated.category =
        catalogOptions.find(
          (item) => item.name === input.draft.category.trim(),
        ) ?? updated.category;
      // Editing a Product never inserts or silently changes a linked Expense.
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? updated : entry)),
      );
    },
    [entries, catalogOptions],
  );

  const value = useMemo(
    () => ({
      entries,
      addProduct,
      updateProduct,
      deleteProduct,
      changeReminder,
    }),
    [entries, addProduct, updateProduct, deleteProduct, changeReminder],
  );

  return (
    <ProductPreviewContext.Provider value={value}>
      {children}
    </ProductPreviewContext.Provider>
  );
}
