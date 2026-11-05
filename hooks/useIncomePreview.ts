// Consumes session-only Income data without coupling screens to its storage.
import { IncomePreviewContext } from "@/providers/IncomePreviewProvider";
import { useContext } from "react";

export function useIncomePreview() {
  const context = useContext(IncomePreviewContext);
  if (!context)
    throw new Error(
      "useIncomePreview must be used within IncomePreviewProvider",
    );
  return context;
}
