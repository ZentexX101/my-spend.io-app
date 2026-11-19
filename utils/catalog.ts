// Pure session-catalog rules; default permissions and historical migrations await API contracts.
export const CATALOG_TYPES = [
  "Income",
  "Expense",
  "Product",
  "Subscription",
  "Transaction",
  "Event",
] as const;
export type CatalogType = (typeof CATALOG_TYPES)[number];
export type CustomCatalogItem = {
  id: string;
  type: CatalogType;
  name: string;
  locked: boolean;
  color?: string;
};
export const CATALOG_LABELS: Record<CatalogType, string> = {
  Income: "Income Source",
  Expense: "Expense Category",
  Product: "Product Category",
  Subscription: "Subscription Category",
  Transaction: "Transaction Method",
  Event: "Event",
};
export function validateCatalogName(
  name: string,
  existing: { name: string; id: string }[],
  except?: string,
) {
  const value = name.trim();
  if (!value) return "Enter a name.";
  if (
    existing.some(
      (item) =>
        item.id !== except &&
        item.name.trim().toLocaleLowerCase() === value.toLocaleLowerCase(),
    )
  )
    return "This name already exists in this group.";
  return "";
}
