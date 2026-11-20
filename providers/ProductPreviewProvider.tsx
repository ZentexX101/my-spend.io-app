// Server Product records and category-scoped alarms; backend alone owns linked Expense creation.
import { createContext, useMemo, useRef, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import {
  getProductCollection,
  getProduct,
  productRecord,
  saveProduct,
  removeProduct,
  type ProductRecord,
} from "@/api/apis/productService";
import {
  getCategoryAlarms,
  alarmSetup,
  alarmInput,
  sendReminder,
  updateAlarm,
  removeAlarm,
  type ReminderAttempt,
} from "@/api/apis/alarmService";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";
import { validateProductDraft } from "@/utils/validators/productValidator";
import type { ProductEntry, ProductSubmission } from "@/types/Product";

export interface ProductSaveResult {
  id: string;
  reminders: ReminderAttempt[];
}
interface ProductPreviewValue {
  entries: ProductEntry[];
  loading: boolean;
  error: unknown;
  pending: boolean;
  refetch: () => void;
  addProduct: (input: ProductSubmission) => Promise<ProductSaveResult>;
  updateProduct: (
    id: string,
    input: ProductSubmission,
    preserveReminders?: boolean,
  ) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  changeReminder: (id: string, change: ReminderChange) => Promise<void>;
}
export const ProductPreviewContext = createContext<
  ProductPreviewValue | undefined
>(undefined);
export function ProductPreviewProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const categories = useCatalogOptions("Product", PRODUCT_CATEGORY_OPTIONS);
  const client = useQueryClient();
  const key = useMemo(() => ["products", account, "collection"], [account]);
  const query = useQuery({
    queryKey: key,
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getProductCollection(account!, signal),
  });
  const alarms = useQuery({
    queryKey: ["productAlarms", account],
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getCategoryAlarms("product", signal),
  });
  const entries = useMemo(
    () =>
      !account || isLoading
        ? []
        : (query.data || []).map((row) => ({
            ...productRecord(row, categories),
            alert: alarmSetup(
              (alarms.data || []).filter(
                (alarm) => alarm.notificationOf === row.productId,
              ),
            ),
          })),
    [account, isLoading, query.data, categories, alarms.data],
  );
  const current = useRef(entries);
  current.current = entries;
  const locked = useRef(false);
  const mutation = useMutation({
    mutationFn: (request: () => Promise<ProductRecord>) => request(),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const active = () => !!account && owner.current === account;
  const ensureActive = () => {
    if (!active())
      throw Error("Your account has changed. Please sign in again.");
  };
  const invalidate = () => {
    if (!active()) return;
    for (const prefix of [
      "products",
      "productAlarms",
      "expenses",
      "homeStats",
      "reports",
      "latestAlarm",
      "budgets",
      "catalog",
    ]) {
      void client.invalidateQueries({ queryKey: [prefix, account] });
    }
  };
  const write = async (
    request: () => Promise<ProductRecord>,
    deleted = false,
  ) => {
    ensureActive();
    try {
      const record = await mutation.mutateAsync(request);
      productRecord(record, categories);
      ensureActive();
      client.setQueryData<ProductRecord[]>(key, (previous) =>
        previous
          ? deleted
            ? previous.filter((row) => row.productId !== record.productId)
            : [
                record,
                ...previous.filter((row) => row.productId !== record.productId),
              ]
          : previous,
      );
      if (deleted)
        client.removeQueries({
          queryKey: ["products", account, "detail", record.productId],
          exact: true,
        });
      else
        client.setQueryData(
          ["products", account, "detail", record.productId],
          record,
        );
      return record;
    } finally {
      invalidate();
    }
  };
  const withLock = async <T,>(action: () => Promise<T>): Promise<T> => {
    ensureActive();
    if (locked.current)
      throw Error("Please wait for the current Product request.");
    locked.current = true;
    try {
      return await action();
    } finally {
      locked.current = false;
    }
  };
  // Manager updates alarm IDs directly, never recreates a Product. Fetch history before applying optimistic-concurrency checks.
  const changeReminder = (id: string, change: ReminderChange) =>
    withLock(async () => {
      const entry =
        current.current.find((row) => row.id === id) ||
        productRecord(await getProduct(id), categories);
      ensureActive();
      const records = (await getCategoryAlarms("product")).filter(
        (row) => row.notificationOf === id,
      );
      ensureActive();
      const before = alarmSetup(records);
      const after = applyReminderChange(before, change);
      const previous = before.custom?.rows || [];
      const next = after.custom?.rows || [];
      try {
        for (const row of next) {
          ensureActive();
          const input = {
            ...alarmInput(
              row,
              id,
              entry.name,
              user!.userTimeZone,
              after.custom?.cardLastDigits,
            ),
            category: "product",
          };
          const old = previous.find((item) => item.id === row.id);
          if (old) {
            const oldInput = {
              ...alarmInput(
                old,
                id,
                entry.name,
                user!.userTimeZone,
                before.custom?.cardLastDigits,
              ),
              category: "product",
            };
            if (JSON.stringify(oldInput) !== JSON.stringify(input))
              await updateAlarm(row.id, input);
          } else {
            const attempt: ReminderAttempt = { input, status: "missing" };
            await sendReminder(attempt);
            if (attempt.status !== "confirmed")
              throw Error(
                attempt.error ||
                  "Reminder outcome is uncertain. Check Manage Reminder.",
              );
          }
        }
        for (const old of previous) {
          ensureActive();
          if (!next.some((row) => row.id === old.id)) await removeAlarm(old.id);
        }
      } finally {
        invalidate();
      }
    });
  const value: ProductPreviewValue = {
    entries,
    loading: !!account && (query.isPending || alarms.isPending),
    error: query.error || alarms.error,
    pending: mutation.isPending,
    refetch: () => {
      void query.refetch();
      void alarms.refetch();
    },
    changeReminder,
    addProduct: (input) =>
      withLock(async () => {
        if (Object.keys(validateProductDraft(input.draft)).length)
          throw Error("Please review Product fields.");
        if (input.alert.kind !== null)
          applyReminderChange(
            { kind: null },
            { type: "setup", expected: { kind: null }, setup: input.alert },
          );
        const record = await write(() => saveProduct(input, categories));
        const reminders: ReminderAttempt[] = (
          input.alert.custom?.rows || []
        ).map((row) => ({
          input: {
            ...alarmInput(
              row,
              record.productId,
              input.draft.name,
              user!.userTimeZone,
              input.alert.custom?.cardLastDigits,
            ),
            category: "product",
          },
          status: "missing",
        }));
        for (const attempt of reminders) {
          if (!active()) break;
          await sendReminder(attempt);
        }
        invalidate();
        return { id: record.productId, reminders };
      }),
    updateProduct: async (id, input, preserveReminders = true) => {
      await withLock(async () => {
        if (
          Object.keys(
            validateProductDraft(input.draft, { allowExpiredWarranty: true }),
          ).length
        )
          throw Error("Please review Product fields.");
        await write(() => saveProduct(input, categories, id));
      });
      if (!preserveReminders) {
        const before = current.current.find((row) => row.id === id)?.alert;
        if (before)
          await changeReminder(id, {
            type: "setup",
            expected: before,
            setup: input.alert,
          });
      }
    },
    deleteProduct: (id) =>
      withLock(async () => {
        await write(() => removeProduct(id), true);
      }),
  };
  return (
    <ProductPreviewContext.Provider value={value}>
      {children}
    </ProductPreviewContext.Provider>
  );
}
