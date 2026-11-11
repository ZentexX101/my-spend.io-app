// Reads the shared session-only Loan records; catches a missing root provider early.
import { LoanPreviewContext } from "@/providers/LoanPreviewProvider";
import { useContext } from "react";

export function useLoanPreview() {
  const context = useContext(LoanPreviewContext);
  if (!context)
    throw new Error("useLoanPreview must be used within LoanPreviewProvider");
  return context;
}
