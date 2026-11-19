// Catalog envelopes are normalized here; screens never use parent categoryId as a row ID.
import api from "@/utils/api";
import { CATALOG_TYPES, type CatalogType, type CustomCatalogItem } from "@/utils/catalog";

interface CategoryRow { subCategoryId: string; name: string; color?: string }
interface CategoryGroup { type: CatalogType; categories: CategoryRow[] }
export function unpack<T>(body: { success?: boolean; message?: string; data?: T }): T {
  if (body?.success !== true || body.data === undefined) throw new Error(body?.message || "Invalid server response.");
  return body.data;
}
export function catalogItems(groups: CategoryGroup[]): CustomCatalogItem[] {
  if (!Array.isArray(groups)) throw new Error("Invalid category list.");
  return groups.filter(group => CATALOG_TYPES.includes(group.type)).flatMap(group => {
    if (!Array.isArray(group.categories)) throw new Error("Invalid category group.");
    return group.categories.map(row => {
      if (!row.subCategoryId || typeof row.name !== "string") throw new Error("Invalid category identifier.");
      return { id: row.subCategoryId, type: group.type, name: row.name, color: row.color, locked: false };
    });
  });
}
export async function getCatalog(signal?: AbortSignal) {
  const { data } = await api.get("/category/get-all-categories", { signal });
  return catalogItems(unpack<{ categories: CategoryGroup[] }>(data).categories);
}
export async function getDefaultChoices(type: CatalogType, signal?: AbortSignal) {
  const { data } = await api.get(`/category-default/get-category-by-type/${type}`, { signal });
  const rows = unpack<CategoryRow[]>(data);
  if (!Array.isArray(rows)) throw new Error("Invalid default category list.");
  return rows;
}
export async function getLegacyEvents(signal?: AbortSignal) {
  const { data } = await api.get("/event/get-event-by-type", { signal });
  const rows = unpack<{ events: { name?: string; label?: string; eventId?: string }[] }>(data).events;
  if (!Array.isArray(rows)) throw new Error("Invalid event list.");
  return rows.map(row => ({ id: row.eventId || row.name || row.label || "", name: row.name || row.label || "" })).filter(row => row.name);
}
export async function writeCatalog(input: { type: CatalogType; name?: string; id?: string; remove?: boolean }) {
  const params = { type: input.type, subCategoryId: input.id };
  const response = input.remove
    ? await api.delete("/category/delete-category", { params })
    : input.id
      ? await api.patch("/category/update-category-name", { name: input.name }, { params })
      : await api.post("/category/create-category", { type: input.type, categories: [{ name: input.name }] });
  return catalogItems([unpack<{ category: CategoryGroup }>(response.data).category]);
}
