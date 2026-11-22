// Reports display server measures in the signed-in account currency without changing amounts or global form formatting.
import { useAuth } from "@/providers/AuthContexProvider";
import { useMemo } from "react";
import { createMoneyFormatter } from "@/utils/money";
export function useReportMoney() {
  const { user } = useAuth();
  const currency = user?.currency || "USD";
  return useMemo(() => {
    const regular = createMoneyFormatter(currency);
    const compact = createMoneyFormatter(currency, true);
    return (value: number, short = false) =>
      (short ? compact : regular)(value);
  }, [currency]);
}
