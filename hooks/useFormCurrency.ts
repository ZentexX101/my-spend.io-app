import { useAuth } from "@/providers/AuthContexProvider";
import { formCurrency } from "@/utils/formCurrency";

// Saved profile changes update empty-field hints without rewriting a form's draft.
export function useFormCurrency() {
  const { user } = useAuth();
  return formCurrency(user?.currency);
}
