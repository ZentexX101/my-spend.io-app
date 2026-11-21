// Tracked Subscription JSON API; server owns End Date fallback,
// never creates a client-side Expense.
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
  const validDate = (value: unknown) =>
    typeof value === "string" && !!parseDateOnly(value.slice(0, 10));

  const checks: [string, boolean][] = [
    ["subscriptionId", !!row?.subscriptionId],
    ["platformName", !!row?.platformName],
    ["paymentCycle", !!row?.paymentCycle],
    ["subscriptionFee", Number.isFinite(row?.subscriptionFee)],
    ["startDate", validDate(row?.startDate)],
    ["category", row?.category == null || typeof row.category === "string"],
    [
      "nextPaymentDate",
      !row?.nextPaymentDate || validDate(row.nextPaymentDate),
    ],
    ["endDate", !row?.endDate || validDate(row.endDate)],
  ];

  const invalid = checks
    .filter(([, valid]) => !valid)
    .map(([field]) => field);

  if (invalid.length) {
    throw Error(
      "Invalid Subscription response: " + invalid.join(", ") + ".",
    );
  }

  // Optional read fields may be absent in older records.
  // Never fabricate a renewal date.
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
      (category) =>
        category.name.toLowerCase() === record.category.toLowerCase(),
    ) || {
      id: record.category,
      name: record.category,
    },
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
  const response = await api.get(
    "/subscription/single-user-subscriptions/" +
      encodeURIComponent(account),
    {
      params: { page: 1, limit: 20, ...params },
      signal,
    },
  );

  const data = unpack<SubscriptionCollection>(response.data);

  if (
    !Array.isArray(data?.subscription) ||
    !Array.isArray(data.subscriptionWithoutLimit) ||
    !Number.isFinite(data.totalSubscriptions)
  ) {
    throw Error("Invalid Subscription list.");
  }

  data.subscription = data.subscription.map(validateRecord);
  return data;
}

// Both server lists are paginated.
// Home/Overview need the complete collection, independent of Log filters.
export async function getSubscriptionCollection(
  account: string,
  signal?: AbortSignal,
) {
  const rows = new Map<string, SubscriptionRecord>();
  let fetchedCount = 0;

  for (let page = 1; ; page++) {
    const data = await getSubscriptions(
      account,
      { page, limit: 100 },
      signal,
    );

    fetchedCount += data.subscription.length;

    data.subscription.forEach((row) => {
      rows.set(row.subscriptionId, row);
    });

    // Server total counts raw documents.
    // Map.size counts unique IDs, so it must not control pagination.
    if (fetchedCount >= data.totalSubscriptions) {
      return [...rows.values()];
    }

    // An empty page before the reported total means the collection changed.
    if (!data.subscription.length) {
      throw Error("Subscription collection changed. Please refresh.");
    }
  }
}

export async function getSubscription(
  id: string,
  signal?: AbortSignal,
) {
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
  const draft = input.draft;

  if (
    !parseDateOnly(draft.startDate) ||
    !parseDateOnly(draft.nextBillingDate) ||
    (draft.endDate && !parseDateOnly(draft.endDate)) ||
    !Number.isFinite(Number(draft.amount))
  ) {
    throw Error("Invalid Subscription date or amount.");
  }

  // Keep the established date-only transport convention.
  // Empty End Date invokes the backend fallback on POST/PUT.
  return {
    platformName: draft.serviceName.trim(),
    subscriptionFee: Number(draft.amount),
    paymentCycle: draft.billingFrequency,
    category: draft.category,
    paymentMethod: draft.paymentMethod,
    lastThreeDigitsOfCard:
      draft.paymentMethod === "Credit Card"
        ? draft.cardLastDigits.trim()
        : "",
    startDate: draft.startDate + "T00:00:00.000Z",
    nextPaymentDate: draft.nextBillingDate + "T00:00:00.000Z",
    endDate: draft.endDate
      ? draft.endDate + "T00:00:00.000Z"
      : "",
    isAutoRenewal: draft.isAutoRenewal,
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
              "/subscription/update-subscription/" +
                encodeURIComponent(id),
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
          "/subscription/delete-subscription/" +
            encodeURIComponent(id),
        )
      ).data,
    ),
  );
}