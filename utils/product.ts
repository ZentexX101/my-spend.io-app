// Pure Product preview adapters; no API calls, uploads or notification scheduling.
import type { IncomeLogFilters } from "@/types/Income";
import type {
  ProductDraft,
  ProductEntry,
  ProductLocalDocument,
  ProductSubmission,
} from "@/types/Product";
import type { ExpenseDraft } from "@/types/Transaction";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import { parseDateOnly } from "@/utils/date";
import { isProductCardMethod } from "@/utils/validators/productValidator";

export function getProductDocumentExportInfo(document: ProductLocalDocument) {
  const formats: Record<string, string> = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
    "image/gif": "gif",
    "image/avif": "avif",
    "image/bmp": "bmp",
    "image/tiff": "tiff",
  };
  const supplied = document.mimeType?.toLowerCase();
  const originalExtension = (
    document.name.match(/\.([a-z0-9]+)$/i)?.[1] ??
    document.uri.split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1]
  )?.toLowerCase();
  const inferred = Object.entries(formats).find(
    ([, extension]) => extension === originalExtension,
  )?.[0];
  const mimeType =
    supplied && formats[supplied]
      ? supplied
      : originalExtension === "jpeg"
        ? "image/jpeg"
        : (inferred ?? supplied ?? "application/octet-stream");
  const extension = formats[mimeType] ?? originalExtension ?? "bin";
  const base =
    document.name
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[a-z0-9]+$/i, "")
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "document";
  return { name: `${base}.${extension}`, mimeType };
}

export function createProductSnapshot(
  id: string,
  input: ProductSubmission,
): ProductEntry {
  const { draft, documents, alert } = input;
  const categoryName = draft.category.trim();

  return {
    ...draft,
    id,
    createdAt: Date.now(),
    name: draft.name.trim(),
    price: Number(draft.price),
    category: {
      ...(PRODUCT_CATEGORY_OPTIONS.find(
        (category) => category.name === categoryName,
      ) ?? { id: categoryName, name: categoryName }),
    },
    shopDetails: draft.shopDetails.trim(),
    cardLastDigits: isProductCardMethod(draft.paymentMethod)
      ? draft.cardLastDigits.trim()
      : "",
    documents: {
      invoice: documents.invoice ? { ...documents.invoice } : null,
      product: documents.product ? { ...documents.product } : null,
    },
    alert: {
      kind: alert.kind,
      ...(alert.kind === "custom" && alert.custom
        ? {
            custom: {
              ...alert.custom,
              rows: alert.custom.rows.map((row) => ({ ...row })),
            },
          }
        : {}),
    },
  };
}

export function productToExpenseDraft(
  draft: ProductDraft,
  productId: string,
): ExpenseDraft {
  return {
    name: draft.name.trim(),
    amount: draft.price.trim(),
    date: draft.warrantyStartDate,
    category: draft.category.trim(),
    event: "Regular",
    paymentMethod: draft.paymentMethod,
    transactionId: "",
    notes: `Product purchase (${productId})`,
  };
}

// Edit uses a separate draft; changing it must never mutate the stored record.
export function productEntryToDraft(entry: ProductEntry): ProductDraft {
  return {
    name: entry.name,
    price: String(entry.price),
    category: entry.category.name,
    shopDetails: entry.shopDetails,
    paymentMethod: entry.paymentMethod,
    cardLastDigits: entry.cardLastDigits,
    warrantyStartDate: entry.warrantyStartDate,
    warrantyEndDate: entry.warrantyEndDate,
    addToExpense: entry.addToExpense,
  };
}

export function applyProductEdit(
  entry: ProductEntry,
  input: ProductSubmission,
): ProductEntry {
  const updated = createProductSnapshot(entry.id, input);
  return {
    ...updated,
    createdAt: entry.createdAt,
    linkedExpenseId: entry.linkedExpenseId,
    addToExpense: entry.addToExpense,
    category:
      input.draft.category.trim() === entry.category.name
        ? { ...entry.category }
        : updated.category,
  };
}

export function filterProductEntries(
  entries: ProductEntry[],
  filters: IncomeLogFilters,
  search: string,
): ProductEntry[] {
  const query = search.trim().toLowerCase();

  return entries
    .filter(
      (entry) =>
        parseDateOnly(entry.warrantyStartDate) &&
        (!query ||
          [
            entry.name,
            entry.category.name,
            entry.shopDetails,
            entry.paymentMethod,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)) &&
        (!filters.startDate || entry.warrantyStartDate >= filters.startDate) &&
        (!filters.endDate || entry.warrantyStartDate <= filters.endDate) &&
        (!filters.categories.length ||
          filters.categories.includes(entry.category.name)) &&
        (filters.method === "Default" ||
          entry.paymentMethod === filters.method),
    )
    .sort(
      (a, b) =>
        b.warrantyStartDate.localeCompare(a.warrantyStartDate) ||
        b.createdAt - a.createdAt,
    );
}

export function getProductChannels(
  entry: ProductEntry,
): ("Call" | "SMS" | "Email")[] {
  if (entry.alert.kind === "email") return ["Email"];
  if (entry.alert.kind !== "custom" || !entry.alert.custom) return [];

  const channels: ("Call" | "SMS" | "Email")[] = [];
  if (entry.alert.custom.rows.some((row) => row.call)) channels.push("Call");
  if (entry.alert.custom.rows.some((row) => row.sms)) channels.push("SMS");
  if (entry.alert.custom.rows.some((row) => row.email)) channels.push("Email");
  return channels;
}
