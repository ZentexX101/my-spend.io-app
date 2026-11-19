import { getCatalog, getDefaultChoices, getLegacyEvents, writeCatalog } from "@/api/apis/catalogService";
import { useAuth } from "@/providers/AuthContexProvider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// Account-scoped server catalog; draft locks never rewrite financial history.
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import {
  CATALOG_TYPES,
  validateCatalogName,
  type CatalogType,
  type CustomCatalogItem,
} from "@/utils/catalog";
import {
  INCOME_SOURCE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from "@/utils/constants/transaction";
import {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_EVENT_OPTIONS,
} from "@/utils/constants/expense";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import { SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";

export const CATALOG_DEFAULTS = {
  Income: INCOME_SOURCE_OPTIONS,
  Expense: EXPENSE_CATEGORY_OPTIONS,
  Product: PRODUCT_CATEGORY_OPTIONS,
  Subscription: SUBSCRIPTION_CATEGORY_OPTIONS,
  Transaction: PAYMENT_METHOD_OPTIONS,
  Event: EXPENSE_EVENT_OPTIONS,
};
type Choice = { id: string; name: string };
type CatalogContextValue = {
  custom: CustomCatalogItem[];
  save: (type: CatalogType, name: string, id?: string) => Promise<string>;
  remove: (id: string) => Promise<void>;
  lock: (type: CatalogType, name: string) => void;
  loading: boolean;
  pending: boolean;
  error: unknown;
  refetch: () => void;
};
const CatalogContext = createContext<CatalogContextValue | null>(null);
export function CatalogProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.userId;
  const client = useQueryClient();
  const key = ["catalog", userId, "custom"];
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => getCatalog(signal), enabled: !!userId && !authLoading });
  const [locks, setLocks] = useState<{ userId?: string; names: string[] }>({ names: [] });
  const custom = useMemo(() => (userId && !authLoading ? query.data || [] : []).map(item => ({ ...item, locked: locks.userId === userId && locks.names.includes(item.type + ":" + item.name) })), [userId, authLoading, query.data, locks]);
  const current = useRef(custom);
  current.current = custom;
  const owner = useRef(userId);
  owner.current = userId;
  const inFlight = useRef(false);
  const mutation = useMutation({ mutationFn: writeCatalog, retry: false, gcTime: 0, meta: { persist: false } });
  const commit = async (input: Parameters<typeof writeCatalog>[0]) => {
    if (!userId || owner.current !== userId || authLoading) throw Error("Please sign in to manage categories.");
    if (inFlight.current) throw Error("Please wait for the current category change.");
    inFlight.current = true;
    try {
      const rows = await mutation.mutateAsync(input);
      if (owner.current !== userId) throw Error("Your account has changed.");
      client.setQueryData<CustomCatalogItem[]>(key, previous => [...(previous || []).filter(item => item.type !== input.type), ...rows]);
      void client.invalidateQueries({ queryKey: key });
      return rows;
    } finally { inFlight.current = false; }
  };
  return <CatalogContext.Provider value={{
    custom, loading: !!userId && query.isPending, pending: mutation.isPending,
    error: query.error, refetch: () => { void query.refetch(); },
    async save(type, name, id) {
      const original = id ? current.current.find(item => item.id === id) : undefined;
      if (!CATALOG_TYPES.includes(type) || (id && (!original || original.locked || original.type !== type))) throw Error("This choice is protected or no longer available.");
      const error = validateCatalogName(name, [...CATALOG_DEFAULTS[type], ...current.current.filter(item => item.type === type)], id);
      if (error) throw Error(error);
      const rows = await commit({ type, name: name.trim(), id });
      const saved = rows.find(item => id ? item.id === id : item.name.toLowerCase() === name.trim().toLowerCase());
      if (!saved) throw Error("Category saved. Refresh the list to see its latest state.");
      return saved.id;
    },
    async remove(id) {
      const item = current.current.find(row => row.id === id);
      if (!item || item.locked) throw Error("This choice is protected or no longer available.");
      await commit({ type: item.type, id, remove: true });
    },
    lock(type, name) {
      current.current = current.current.map(item => item.type === type && item.name === name ? { ...item, locked: true } : item);
      setLocks(previous => {
      const names = previous.userId === userId ? previous.names : [];
      const id = type + ":" + name;
      return names.includes(id) ? previous : { userId, names: [...names, id] };
    }); },
  }}>{children}</CatalogContext.Provider>;
}
export function useCatalog() {
  const value = useContext(CatalogContext);
  if (!value) throw Error("CatalogProvider is required.");
  return value;
}
export function useCatalogOptions<T extends Choice>(
  type: CatalogType,
  defaults: T[],
): T[] {
  const { custom } = useCatalog();
  const { user, isLoading } = useAuth();
  const remote = useQuery({ queryKey: ["catalog", user?.userId, "defaults", type], queryFn: ({ signal }) => getDefaultChoices(type, signal), enabled: !!user?.userId && !isLoading, staleTime: 300000 });
  const events = useQuery({ queryKey: ["catalog", user?.userId, "legacy-events"], queryFn: ({ signal }) => getLegacyEvents(signal), enabled: type === "Event" && !!user?.userId && !isLoading });
  return useMemo(() => {
    const base: (T & { color?: string })[] = defaults.map(item => ({ ...item, color: remote.data?.find(row => row.name.toLowerCase() === item.name.toLowerCase())?.color ?? (item as T & { color?: string }).color }));
    const extra = [...(remote.data || []).map(row => ({ id: row.subCategoryId, name: row.name, color: row.color })), ...(events.data || []), ...custom.filter(item => item.type === type)];
    const seen = new Set(base.map(row => row.name.trim().toLowerCase()));
    for (const item of extra) {
      const name = item.name.trim().toLowerCase();
      if (seen.has(name)) continue;
      seen.add(name);
      base.push({ ...defaults[defaults.length - 1], ...item, iconKey: undefined, imageUrl: undefined, isTestFixture: false } as T & { color?: string });
    }
    return base;
  }, [custom, defaults, type, remote.data, events.data]);
}
// Conservative session lock also protects options selected in unsaved/restored drafts.
export function useCatalogDraftLock(type: CatalogType, name: string) {
  const { lock } = useCatalog();
  useEffect(() => {
    if (name) lock(type, name);
  }, [type, name, lock]);
}
