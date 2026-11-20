// Pure Subscription draft/Overview adapters; no automatic charges or notification delivery.
import type { IncomeLogFilters } from "@/types/Income";
import type {
  SubscriptionEntry,
  SubscriptionSubmission,
  SubscriptionDraft,
} from "@/types/Subscription";
import { SUBSCRIPTION_CATEGORY_OPTIONS } from "@/utils/constants/subscription";
import { hasCustomAlertErrors, validateCustomAlertDraft } from "@/utils/alert";
import { parseDateOnly, toDateOnly } from "@/utils/date";
import { validateSubscriptionDraft } from "@/utils/validators/subscriptionValidator";

export function subscriptionEntryToDraft(
  entry: SubscriptionEntry,
): SubscriptionDraft {
  return {
    serviceName: entry.serviceName,
    category: entry.category.name,
    billingFrequency: entry.billingFrequency,
    amount: String(entry.amount),
    startDate: entry.startDate,
    nextBillingDate: entry.nextBillingDate,
    endDate: entry.endDate,
    paymentMethod: entry.paymentMethod,
    cardLastDigits: entry.cardLastDigits,
    isAutoRenewal: entry.isAutoRenewal,
  };
}

export function assertValidSubscription(
  input: SubscriptionSubmission,
  original?: SubscriptionEntry,
  now = new Date(),
) {
  const unchangedBilling =
    original?.nextBillingDate === input.draft.nextBillingDate;
  if (
    Object.keys(
      validateSubscriptionDraft(input.draft, toDateOnly(now), {
        allowPastBilling: unchangedBilling,
        existingCycle: original?.billingFrequency,
        existingEndDate: original?.endDate,
      }),
    ).length
  ) {
    throw new Error(
      "Please review the required Subscription fields and dates.",
    );
  }
  const unchangedCustom =
    original?.alert.kind === "custom" &&
    JSON.stringify(original.alert.custom) ===
      JSON.stringify(input.alert.custom);
  if (
    input.alert.kind === "custom" &&
    (!input.alert.custom ||
      (!unchangedCustom &&
        hasCustomAlertErrors(
          validateCustomAlertDraft(input.alert.custom, now),
        )))
  ) {
    throw new Error("Please review your reminder dates, times and channels.");
  }
}

export function createSubscriptionSnapshot(
  id: string,
  input: SubscriptionSubmission,
  original?: SubscriptionEntry,
): SubscriptionEntry {
  const { draft, alert } = input;
  const categoryName = draft.category.trim();
  return {
    ...draft,
    id,
    createdAt: original?.createdAt ?? Date.now(),
    serviceName: draft.serviceName.trim(),
    amount: Number(draft.amount),
    category: {
      ...(original?.category.name === categoryName
        ? original.category
        : (SUBSCRIPTION_CATEGORY_OPTIONS.find(
            (item) => item.name === categoryName,
          ) ?? { id: categoryName, name: categoryName })),
    },
    cardLastDigits:
      draft.paymentMethod === "Credit Card" ? draft.cardLastDigits.trim() : "",
    alert: {
      kind: alert.kind,
      ...(alert.kind === "custom" && alert.custom
        ? {
            custom: {
              ...alert.custom,
              cardLastDigits:
                draft.paymentMethod === "Credit Card"
                  ? draft.cardLastDigits.trim()
                  : "",
              rows: alert.custom.rows.map((row) => ({ ...row })),
            },
          }
        : {}),
    },
  };
}

export function filterSubscriptionEntries(
  entries: SubscriptionEntry[],
  filters: IncomeLogFilters,
  search: string,
): SubscriptionEntry[] {
  const query = search.trim().toLowerCase();
  return entries
    .filter(
      (entry) =>
        parseDateOnly(entry.startDate) &&
        (!query ||
          [
            entry.serviceName,
            entry.category.name,
            entry.billingFrequency,
            entry.paymentMethod,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)) &&
        (!filters.startDate || entry.startDate >= filters.startDate) &&
        (!filters.endDate || entry.startDate <= filters.endDate) &&
        (!filters.categories.length ||
          filters.categories.includes(entry.category.name)) &&
        (filters.method === "Default" ||
          entry.paymentMethod === filters.method),
    )
    .sort(
      (a, b) =>
        b.startDate.localeCompare(a.startDate) || b.createdAt - a.createdAt,
    );
}

export function getSubscriptionChannels(
  entry: SubscriptionEntry,
): ("Call" | "SMS" | "Email")[] {
  if (entry.alert.kind === "email") return ["Email"];
  if (entry.alert.kind !== "custom" || !entry.alert.custom) return [];
  const result: ("Call" | "SMS" | "Email")[] = [];
  if (entry.alert.custom.rows.some((row) => row.call)) result.push("Call");
  if (entry.alert.custom.rows.some((row) => row.sms)) result.push("SMS");
  if (entry.alert.custom.rows.some((row) => row.email)) result.push("Email");
  return result;
}

export function buildSubscriptionOverview(
  entries: SubscriptionEntry[],
  start: string,
  end: string,
  today = toDateOnly(new Date()),
) {
  const period = entries.filter(
    (entry) =>
      (!start || entry.startDate >= start) && (!end || entry.startDate <= end),
  );
  return {
    total: period.length,
    alertsEnabled: period.filter((entry) => entry.nextBillingDate >= today)
      .length,
  };
}

export function getSubscriptionRenewals(entries: SubscriptionEntry[]) {
  return entries.flatMap((entry) => {
    const date = parseDateOnly(entry.nextBillingDate);
    if (!date || (entry.endDate && entry.nextBillingDate > entry.endDate))
      return [];
    // Billing has a date, not an alarm time: countdown uses the end of that local day.
    date.setHours(23, 59, 59, 999);
    return [
      {
        id: entry.id,
        title: entry.serviceName,
        subtitle: `Next billing: ${entry.nextBillingDate} (date only)`,
        scheduledAt: date.getTime(),
      },
    ];
  });
}

export function getUpcomingSubscriptions(
  entries: SubscriptionEntry[],
  today = toDateOnly(new Date()),
) {
  return entries
    .filter(
      (e) => !!parseDateOnly(e.nextBillingDate) && e.nextBillingDate >= today,
    )
    .sort(
      (a, b) =>
        a.nextBillingDate.localeCompare(b.nextBillingDate) ||
        a.id.localeCompare(b.id),
    );
}
