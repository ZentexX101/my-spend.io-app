// Accesses the shared server-backed Expense store and isolated deferred feature previews.
import { useContext } from "react";
import { ExpensePreviewContext } from "@/providers/ExpensePreviewProvider";
export function useExpensePreview() {
  const context = useContext(ExpensePreviewContext);
  if (!context)
    throw new Error(
      "useExpensePreview must be used within ExpensePreviewProvider",
    );
  return context;
}
