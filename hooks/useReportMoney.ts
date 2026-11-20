// Reports display server measures in the signed-in account currency without changing amounts or global form formatting.
import { useAuth } from "@/providers/AuthContexProvider";
import { useMemo } from "react";
export function useReportMoney() {
  const { user } = useAuth();
  const currency = user?.currency || "USD";
  return useMemo(() => {
    const regular = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    });
    const compact = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    return (value: number, short = false) =>
      (short ? compact : regular).format(value);
  }, [currency]);
}
