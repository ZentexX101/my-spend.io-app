// Tracked Subscription JSON API; server owns End Date fallback, never creates a client-side Expense.
import api from "@/utils/api";
import { unpack } from "./catalogService";
import { parseDateOnly } from "@/utils/date";
import type {
  SubscriptionCategoryOption,
  SubscriptionEntry,
  SubscriptionSubmission,
} from "@/types/Subscription";
export interface SubscriptionRecord {
  subscriptionId: string;
  platformName: string;
  subscriptionFee: number;
  paymentCycle: string;
  category?: string | null;
  paymentMethod: string;
  lastThreeDigitsOfCard?: string;
  startDate: string;
  nextPaymentDate?: string | null;
  endDate?: string;
  isAutoRenewal?: boolean;
  createdAt?: string;
}
export interface SubscriptionParams {
  page?: number;
  limit?: number;
  categories?: string;
  transactionMethods?: string;
  searchText?: string;
  startDate?: string;
  endDate?: string;
}
export interface SubscriptionCollection {
  subscription: SubscriptionRecord[];
  subscriptionWithoutLimit: SubscriptionRecord[];
  totalSubscriptions: number;
}
function validateRecord(row: SubscriptionRecord) {
  if (
    !row?.subscriptionId ||
    !row.platformName ||
    !row.paymentCycle ||
    !Number.isFinite(row.subscriptionFee) ||
    !parseDateOnly(row.startDate?.slice(0, 10)) ||
    (row.category != null && typeof row.category !== "string") ||
    (!!row.nextPaymentDate &&
      !parseDateOnly(row.nextPaymentDate.slice(0, 10))) ||
    (!!row.endDate && !parseDateOnly(row.endDate.slice(0, 10)))
  )
    throw Error("Invalid Subscription response.");
  // Optional read fields may be absent in older records; never fabricate a renewal date.
  return {
    ...row,
    category: row.category || "",
    nextPaymentDate: row.nextPaymentDate || "",
  };
}
export function subscriptionRecord(
  row: SubscriptionRecord,
  categories: SubscriptionCategoryOption[],
): SubscriptionEntry {
  const record = validateRecord(row);
  return {
    id: row.subscriptionId,
    serviceName: row.platformName,
    amount: row.subscriptionFee,
    category: categories.find(
      (c) => c.name.toLowerCase() === record.category.toLowerCase(),
    ) || { id: record.category, name: record.category },
    billingFrequency: row.paymentCycle,
    paymentMethod: row.paymentMethod || "",
    cardLastDigits: row.lastThreeDigitsOfCard || "",
    startDate: row.startDate.slice(0, 10),
    nextBillingDate: record.nextPaymentDate.slice(0, 10),
    endDate: row.endDate?.slice(0, 10) || "",
    isAutoRenewal: !!row.isAutoRenewal,
    createdAt: Date.parse(row.createdAt || row.startDate),
    alert: { kind: null },
  };
}
export async function getSubscriptions(
  account: string,
  params: SubscriptionParams = {},
  signal?: AbortSignal,
) {
  const data = unpack<SubscriptionCollection>(
    (
      await api.get(
        "/subscription/single-user-subscriptions/" +
          encodeURIComponent(account),
        { params: { page: 1, limit: 20, ...params }, signal },
      )
    ).data,
  );
  if (
    !Array.isArray(data?.subscription) ||
    !Array.isArray(data.subscriptionWithoutLimit) ||
    !Number.isFinite(data.totalSubscriptions)
  )
    throw Error("Invalid Subscription list.");
  data.subscription = data.subscription.map(validateRecord);
  return data;
}
// subscriptionWithoutLimit is also paginated: Overview/Home need the complete counted collection, independent of Log filters.
export async function getSubscriptionCollection(
  account: string,
  signal?: AbortSignal,
) {
  const rows = new Map<string, SubscriptionRecord>();
  for (let page = 1; ; page++) {
    const data = await getSubscriptions(account, { page, limit: 100 }, signal);
    const before = rows.size;
    data.subscription.forEach((row) => rows.set(row.subscriptionId, row));
    if (rows.size >= data.totalSubscriptions) return [...rows.values()];
    if (!data.subscription.length || rows.size === before)
      throw Error("Subscription collection changed. Please refresh.");
  }
}
export async function getSubscription(id: string, signal?: AbortSignal) {
  return validateRecord(
    unpack<SubscriptionRecord>(
      (
        await api.get(
          "/subscription/get-subscription/" + encodeURIComponent(id),
          { signal },
        )
      ).data,
    ),
  );
}
export function subscriptionPayload(input: SubscriptionSubmission) {
  const d = input.draft;
  if (
    !parseDateOnly(d.startDate) ||
    !parseDateOnly(d.nextBillingDate) ||
    (d.endDate && !parseDateOnly(d.endDate)) ||
    !Number.isFinite(Number(d.amount))
  )
    throw Error("Invalid Subscription date or amount.");
  // Explicit UTC midnight matches the established financial date-only adapter. Empty End Date invokes backend fallback on POST/PUT.
  return {
    platformName: d.serviceName.trim(),
    subscriptionFee: Number(d.amount),
    paymentCycle: d.billingFrequency,
    category: d.category,
    paymentMethod: d.paymentMethod,
    lastThreeDigitsOfCard:
      d.paymentMethod === "Credit Card" ? d.cardLastDigits.trim() : "",
    startDate: d.startDate + "T00:00:00.000Z",
    nextPaymentDate: d.nextBillingDate + "T00:00:00.000Z",
    endDate: d.endDate ? d.endDate + "T00:00:00.000Z" : "",
    isAutoRenewal: d.isAutoRenewal,
  };
}
export async function saveSubscription(
  input: SubscriptionSubmission,
  id?: string,
) {
  const payload = subscriptionPayload(input);
  return validateRecord(
    unpack<SubscriptionRecord>(
      (
        await (id
          ? api.put(
              "/subscription/update-subscription/" + encodeURIComponent(id),
              payload,
            )
          : api.post("/subscription", payload))
      ).data,
    ),
  );
}
export async function removeSubscription(id: string) {
  return validateRecord(
    unpack<SubscriptionRecord>(
      (
        await api.delete(
          "/subscription/delete-subscription/" + encodeURIComponent(id),
        )
      ).data,
    ),
  );
}
