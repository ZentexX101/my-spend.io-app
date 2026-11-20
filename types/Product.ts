// Product form contracts; these are UI types, not backend request payloads.
import type { AlertDeliveryKind, CustomAlertDraft } from "@/types/Alert";
export interface ProductDraft {
  name: string;
  price: string;
  category: string;
  shopDetails: string;
  paymentMethod: string;
  cardLastDigits: string;
  warrantyStartDate: string;
  warrantyEndDate: string;
  addToExpense: boolean;
}

export type ProductDraftChange = <K extends keyof ProductDraft>(
  field: K,
  value: ProductDraft[K],
) => void;

export type ProductFormErrors = Partial<
  Record<
    | "name"
    | "price"
    | "category"
    | "cardLastDigits"
    | "warrantyStartDate"
    | "warrantyEndDate",
    string
  >
>;

export type ProductCategoryIconKey =
  | "electronics"
  | "home-appliances"
  | "furniture"
  | "computers"
  | "automotive"
  | "tools"
  | "fitness"
  | "others";

export interface ProductCategoryOption {
  id: string;
  name: string;
  iconKey?: ProductCategoryIconKey;
  imageUrl?: string;
  color?: string;
}
// Remote originals are read-only; only newly picked local files enter multipart uploads.
export interface ProductLocalDocument {
  uri: string;
  name: string;
  mimeType?: string;
  fileSize?: number;
  width: number;
  height: number;
  remote?: boolean;
}

export type ProductDocumentKind = "invoice" | "product";

export type ProductSheetStep =
  | "details"
  | "documents"
  | "alert-selection"
  | "alert-config";

export interface ProductAlertSetup {
  kind: AlertDeliveryKind | null;
  custom?: CustomAlertDraft;
}

export interface ProductSubmission {
  draft: ProductDraft;
  documents: Record<ProductDocumentKind, ProductLocalDocument | null>;
  alert: ProductAlertSetup;
}

export interface ProductEntry extends Omit<ProductDraft, "price" | "category"> {
  id: string;
  createdAt: number;
  price: number;
  category: ProductCategoryOption;
  documents: ProductSubmission["documents"];
  alert: ProductAlertSetup;
  linkedExpenseId?: string;
}
