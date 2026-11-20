// Product wire adapters keep server IDs, date-only fields and originals separate from upload drafts.
import api from "@/utils/api";
import { unpack } from "./catalogService";
import { parseDateOnly } from "@/utils/date";
import type {
  ProductCategoryOption,
  ProductEntry,
  ProductLocalDocument,
  ProductSubmission,
} from "@/types/Product";

export interface ProductRecord {
  productId: string;
  name: string;
  price: number;
  category: string;
  purchaseDate: string;
  warrantyEndDate: string;
  transactionMethod?: string;
  description?: string;
  color?: string;
  productImage?: string;
  invoiceImage?: string;
  isAvailableAtExpense?: boolean;
  createdAt?: string;
}
export interface ProductParams {
  page?: number;
  limit?: number;
  categories?: string;
  transactionMethods?: string;
  searchText?: string;
  startDate?: string;
  endDate?: string;
}
export interface ProductCollection {
  products: ProductRecord[];
  productsWithoutLimit: ProductRecord[];
  totalProducts: number;
}
function validateRecord(row: ProductRecord) {
  if (
    !row?.productId ||
    !row.name ||
    !row.category ||
    !Number.isFinite(row.price) ||
    !parseDateOnly(row.purchaseDate?.slice(0, 10)) ||
    !parseDateOnly(row.warrantyEndDate?.slice(0, 10))
  )
    throw Error("Invalid Product response.");
  return row;
}
function remoteDocument(uri?: string): ProductLocalDocument | null {
  if (!uri) return null;
  const pdf = /\.pdf(?:[?#]|$)/i.test(uri);
  return {
    uri,
    name:
      uri.split(/[?#]/)[0].split("/").pop() ||
      (pdf ? "invoice.pdf" : "document.jpg"),
    mimeType: pdf ? "application/pdf" : undefined,
    width: 0,
    height: 0,
    remote: true,
  };
}
export function productRecord(
  row: ProductRecord,
  categories: ProductCategoryOption[],
): ProductEntry {
  if (
    !row?.productId ||
    !row.name ||
    !row.category ||
    !Number.isFinite(row.price) ||
    !parseDateOnly(row.purchaseDate?.slice(0, 10)) ||
    !parseDateOnly(row.warrantyEndDate?.slice(0, 10))
  )
    throw Error("Invalid Product response.");
  return {
    id: row.productId,
    name: row.name,
    price: row.price,
    category: categories.find(
      (item) => item.name.toLowerCase() === row.category.toLowerCase(),
    ) || { id: row.category, name: row.category, color: row.color },
    shopDetails: row.description || "",
    paymentMethod: row.transactionMethod || "",
    cardLastDigits: "",
    warrantyStartDate: row.purchaseDate.slice(0, 10),
    warrantyEndDate: row.warrantyEndDate.slice(0, 10),
    addToExpense: !!row.isAvailableAtExpense,
    createdAt: Date.parse(row.createdAt || row.purchaseDate),
    documents: {
      invoice: remoteDocument(row.invoiceImage),
      product: remoteDocument(row.productImage),
    },
    alert: { kind: null },
  };
}
export async function getProducts(
  account: string,
  params: ProductParams = {},
  signal?: AbortSignal,
) {
  const data = unpack<ProductCollection>(
    (
      await api.get(
        `/products/single-user-products/${encodeURIComponent(account)}`,
        { params: { page: 1, limit: 20, ...params }, signal },
      )
    ).data,
  );
  if (
    !Array.isArray(data?.products) ||
    !Array.isArray(data.productsWithoutLimit) ||
    !Number.isFinite(data.totalProducts)
  )
    throw Error("Invalid Product list.");
  data.products.forEach(validateRecord);
  return data;
}
// Despite its name productsWithoutLimit is paginated. Read every counted page for Overview/legacy report consumers.
export async function getProductCollection(
  account: string,
  signal?: AbortSignal,
) {
  const rows = new Map<string, ProductRecord>();
  for (let page = 1; ; page++) {
    const data = await getProducts(account, { page, limit: 100 }, signal);
    const before = rows.size;
    data.products.forEach((row) => rows.set(row.productId, row));
    if (rows.size >= data.totalProducts) return [...rows.values()];
    if (!data.products.length || rows.size === before)
      throw Error("Product collection changed. Please refresh.");
  }
}
export async function getProduct(id: string, signal?: AbortSignal) {
  return validateRecord(
    unpack<ProductRecord>(
      (
        await api.get(`/products/get-product/${encodeURIComponent(id)}`, {
          signal,
        })
      ).data,
    ),
  );
}
export function productForm(
  input: ProductSubmission,
  categories: ProductCategoryOption[],
  edit = false,
) {
  const d = input.draft;
  if (
    !parseDateOnly(d.warrantyStartDate) ||
    !parseDateOnly(d.warrantyEndDate) ||
    !Number.isFinite(Number(d.price))
  )
    throw Error("Invalid Product date or price.");
  const form = new FormData();
  const fields = {
    name: d.name.trim(),
    price: d.price,
    category: d.category,
    color: categories.find((row) => row.name === d.category)?.color,
    transactionMethod: d.paymentMethod,
    description: d.shopDetails.trim(),
    purchaseDate: d.warrantyStartDate + "T00:00:00.000Z",
    warrantyEndDate: d.warrantyEndDate + "T00:00:00.000Z",
  };
  for (const [key, value] of Object.entries(fields))
    if (value !== undefined) form.append(key, value);
  // Backend Edit treats even string "false" as truthy and can create another Expense. Website omits this flag on Edit.
  if (!edit) form.append("isAvailableAtExpense", String(d.addToExpense));
  for (const [kind, key] of [
    ["product", "productImage"],
    ["invoice", "invoiceImage"],
  ] as const) {
    const doc = input.documents[kind];
    if (doc && !doc.remote)
      form.append(key, {
        uri: doc.uri,
        name: doc.name,
        type: doc.mimeType || "image/jpeg",
      } as unknown as Blob);
  }
  return form;
}
export async function saveProduct(
  input: ProductSubmission,
  categories: ProductCategoryOption[],
  id?: string,
) {
  const form = productForm(input, categories, !!id);
  const options = { headers: { "Content-Type": "multipart/form-data" } };
  const record = validateRecord(
    unpack<ProductRecord>(
      (
        await (id
          ? api.patch(
              `/products/update-product/${encodeURIComponent(id)}`,
              form,
              options,
            )
          : api.post("/products", form, options))
      ).data,
    ),
  );
  // Cloudinary helper can swallow upload failures. A saved Product must not imply a missing file uploaded successfully.
  for (const [kind, field] of [
    ["invoice", "invoiceImage"],
    ["product", "productImage"],
  ] as const) {
    const picked = input.documents[kind];
    if (picked && !picked.remote && !record[field])
      throw Error(
        `Product saved, but ${kind} upload could not be confirmed. Check Product Details before retrying. Reminders have not been confirmed.`,
      );
  }
  return record;
}
export async function removeProduct(id: string) {
  return unpack<ProductRecord>(
    (await api.delete(`/products/delete-product/${encodeURIComponent(id)}`))
      .data,
  );
}
