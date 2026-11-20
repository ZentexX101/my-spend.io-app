// Report projections deliberately cannot be submitted as editable entity records.
import type { ProductEntry } from "./Product";
import type { SubscriptionEntry } from "./Subscription";
export type ProductReportRow = Pick<
  ProductEntry,
  | "id"
  | "name"
  | "price"
  | "category"
  | "warrantyStartDate"
  | "warrantyEndDate"
  | "shopDetails"
>;
export type SubscriptionReportRow = Pick<
  SubscriptionEntry,
  | "id"
  | "serviceName"
  | "amount"
  | "category"
  | "billingFrequency"
  | "nextBillingDate"
  | "isAutoRenewal"
  | "paymentMethod"
  | "cardLastDigits"
>;
