// Explicit export snapshots the visible Log filters, with one request and no eager collection reads.
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "@react-navigation/native";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAppActive } from "./useAppActive";
import { useAlertDialog } from "./useAlertDialog";
import {
  getLogExportRecords,
  type LogEntity,
} from "@/api/apis/logExportService";
import { exportLog } from "@/utils/exportLog";
import { getErrorMessage } from "@/utils/errrorHandler";
import type { IncomeLogFilters } from "@/types/Income";

export default function useLogExport(
  entity: LogEntity,
  filters: IncomeLogFilters,
  search: string,
) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const currency = user?.currency || "USD";
  const focused = useIsFocused(),
    active = useAppActive();
  const available = !!account && !isLoading && focused;
  const signature = JSON.stringify([
    entity,
    account,
    currency,
    filters,
    search,
  ]);
  const current = useRef({ signature, available, active });
  current.current = { signature, available, active };
  const alive = useRef(true),
    request = useRef<AbortController | null>(null),
    locked = useRef(false);
  const nativeHandoff = useRef(false);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { showInfo, showError } = useAlertDialog();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    request.current?.abort();
  }, [signature, available]);
  useEffect(() => {
    // SAF/share activities may background our app. Keep that user-initiated handoff alive,
    // but cancel background network preparation. Account/filter/route guards always apply.
    if (!active && !nativeHandoff.current) request.current?.abort();
  }, [active]);
  const run = async () => {
    if (
      locked.current ||
      !available ||
      !active ||
      !account ||
      current.current.signature !== signature ||
      !current.current.available ||
      !current.current.active
    )
      return;
    locked.current = true;
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    const snapshot = { ...filters, categories: [...filters.categories] };
    const guard = () => {
      if (
        !alive.current ||
        controller.signal.aborted ||
        !current.current.available ||
        (!current.current.active && !nativeHandoff.current) ||
        current.current.signature !== signature
      )
        throw Error("Export cancelled.");
    };
    try {
      const family = {
        Income: "incomes",
        Expense: "expenses",
        Product: "products",
        Subscription: "subscriptions",
        Loan: "loans",
      }[entity];
      const rows = await client.fetchQuery({
        queryKey: [family, account, "export", { filters: snapshot, search }],
        staleTime: 0,
        gcTime: 0,
        retry: false,
        meta: { persist: false },
        queryFn: async ({ signal }) => {
          const cancel = () => controller.abort();
          signal.addEventListener("abort", cancel, { once: true });
          try {
            return await getLogExportRecords(
              entity,
              account,
              snapshot,
              search,
              controller.signal,
            );
          } finally {
            signal.removeEventListener("abort", cancel);
          }
        },
      });
      guard();
      if (!rows.length) {
        showInfo("No matching records to export.", "Export Log");
        return;
      }
      nativeHandoff.current = true;
      const result = await exportLog(entity, rows, account, currency, guard);
      guard();
      if (result === "saved")
        showInfo("CSV saved to the selected folder.", "Export complete");
      if (result === "shared")
        showInfo(
          "CSV handed to the share sheet. Saving depends on the chosen app.",
          "CSV ready",
        );
    } catch (error) {
      if (
        alive.current &&
        !controller.signal.aborted &&
        current.current.available &&
        current.current.active &&
        current.current.signature === signature
      )
        showError(
          getErrorMessage(error, "Unable to export this Log. Please retry."),
        );
    } finally {
      if (request.current === controller) request.current = null;
      locked.current = false;
      nativeHandoff.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return { busy, run };
}
