// Shared session-only custom choices; never rewrites financial records or default options.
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
  save: (type: CatalogType, name: string, id?: string) => string;
  remove: (id: string) => void;
  lock: (type: CatalogType, name: string) => void;
};
const CatalogContext = createContext<CatalogContextValue | null>(null);
export function CatalogProvider({ children }: { children: ReactNode }) {
  const [custom, setCustom] = useState<CustomCatalogItem[]>([]);
  const current = useRef(custom);
  const sequence = useRef(0);
  current.current = custom;
  const value = useMemo<CatalogContextValue>(
    () => ({
      custom,
      save(type, name, id) {
        if (!CATALOG_TYPES.includes(type))
          throw Error("Choose a category type.");
        const original = id
          ? current.current.find((item) => item.id === id)
          : undefined;
        if (id && (!original || original.locked || original.type !== type))
          throw Error(
            "This choice may be in use. Editing is pending API rules.",
          );
        const error = validateCatalogName(
          name,
          [
            ...CATALOG_DEFAULTS[type],
            ...current.current.filter((item) => item.type === type),
          ],
          id,
        );
        if (error) throw Error(error);
        const key = id ?? `custom-${type}-${++sequence.current}`;
        const item: CustomCatalogItem = {
          id: key,
          type,
          name: name.trim(),
          locked: false,
        };
        const next = id
          ? current.current.map((row) => (row.id === id ? item : row))
          : [...current.current, item];
        current.current = next;
        setCustom(next);
        return key;
      },
      remove(id) {
        const item = current.current.find((row) => row.id === id);
        if (!item || item.locked)
          throw Error(
            "This choice may be in use. Deletion is pending API rules.",
          );
        const next = current.current.filter((row) => row.id !== id);
        current.current = next;
        setCustom(next);
      },
      lock(type, name) {
        if (
          !current.current.some(
            (item) => item.type === type && item.name === name && !item.locked,
          )
        )
          return;
        const next = current.current.map((item) =>
          item.type === type && item.name === name
            ? { ...item, locked: true }
            : item,
        );
        current.current = next;
        setCustom(next);
      },
    }),
    [custom],
  );
  return (
    <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
  );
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
  return useMemo(
    () => [
      ...defaults,
      ...custom
        .filter((item) => item.type === type)
        .map((item) => ({
          ...defaults[defaults.length - 1],
          id: item.id,
          name: item.name,
          iconKey: undefined,
          imageUrl: undefined,
          isTestFixture: false,
        })),
    ],
    [custom, defaults, type],
  );
}
// Conservative session lock also protects options selected in unsaved/restored drafts.
export function useCatalogDraftLock(type: CatalogType, name: string) {
  const { lock } = useCatalog();
  useEffect(() => {
    if (name) lock(type, name);
  }, [type, name, lock]);
}
