import { useAuth } from "@/providers/AuthContexProvider";
import { formatLocalMoney } from "@/utils/budget";
import { useCallback } from "react";

// Format saved amounts in the account currency without converting their value.
export function useAccountMoney() {
  const { user } = useAuth();
  return useCallback(
    (amount: number) => formatLocalMoney(amount, user?.currency),
    [user?.currency],
  );
}
