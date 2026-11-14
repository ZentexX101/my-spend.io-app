// Normalizes local reminder owners without duplicating or changing their state.
import type { AlertDeliveryKind, CustomAlertDraft } from "@/types/Alert";
import type {
  NotificationChannel,
  NotificationEntry,
  NotificationSection,
  NotificationSource,
  NotificationSources,
  NotificationFilters,
} from "@/types/Notification";
import {
  canManageTransactionAlerts,
  getAlertRowTimestamp,
} from "@/utils/alert";

export function createNotificationFilters(): NotificationFilters {
  return { startDate: "", endDate: "", categories: [], method: "Default" };
}

export const NOTIFICATION_DETAIL_ROUTES = {
  expense: "/expense-details",
  product: "/product-details",
  loan: "/loan-details",
  subscription: "/subscription-details",
} as const;

export function notificationEntriesToCsv(entries: NotificationEntry[]): string {
  const cell = (value: string) => {
    // Spreadsheet formula injection must not execute user-entered names/messages.
    const safe = /^[\s]*[=+@\-]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = entries.map((entry) => [
    entry.title,
    entry.source,
    entry.date ?? "Default schedule",
    entry.time ?? "",
    entry.channels.join(" / "),
    entry.message,
  ]);
  return (
    "\uFEFF" +
    [["Item", "Type", "Date", "Time", "Channels", "Message"], ...rows]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}

export function filterNotificationEntries(
  entries: NotificationEntry[],
  filters: NotificationFilters,
): NotificationEntry[] {
  return entries.filter(
    (entry) =>
      (!filters.startDate ||
        (entry.date !== null && entry.date >= filters.startDate)) &&
      (!filters.endDate ||
        (entry.date !== null && entry.date <= filters.endDate)) &&
      (!filters.categories.length ||
        filters.categories.includes(entry.source) ||
        filters.categories.includes(
          NOTIFICATION_GROUPS.find((group) => group.key === entry.source)!
            .label,
        )) &&
      (filters.method === "Default" ||
        entry.channels.some((channel) => channel === filters.method)),
  );
}

export function getNextNotification(
  entries: NotificationEntry[],
  now: number,
): NotificationEntry | null {
  return entries.reduce<NotificationEntry | null>(
    (nearest, entry) =>
      entry.scheduledAt !== null &&
      Number.isFinite(entry.scheduledAt) &&
      entry.scheduledAt > now &&
      (nearest === null || entry.scheduledAt < nearest.scheduledAt!)
        ? entry
        : nearest,
    null,
  );
}

export function getNotificationCountdown(scheduledAt: number, now: number) {
  const minutes = Math.max(0, Math.ceil((scheduledAt - now) / 60_000));
  return [
    {
      label: "Day",
      value: String(Math.floor(minutes / 1440)).padStart(2, "0"),
    },
    {
      label: "Hours",
      value: String(Math.floor((minutes % 1440) / 60)).padStart(2, "0"),
    },
    { label: "Minutes", value: String(minutes % 60).padStart(2, "0") },
  ];
}

export const NOTIFICATION_GROUPS: {
  key: NotificationSource;
  title: string;
  label: string;
}[] = [
  { key: "expense", title: "My Expense", label: "Expense" },
  { key: "product", title: "My Product", label: "Product" },
  { key: "loan", title: "My Loan", label: "Loan" },
  { key: "subscription", title: "My Subscription", label: "Subscription" },
];

type NotificationIdentity = Pick<NotificationEntry, "parentId" | "title"> &
  (
    | {
        source: "expense";
        category: Extract<NotificationEntry, { source: "expense" }>["category"];
      }
    | {
        source: "product";
        category: Extract<NotificationEntry, { source: "product" }>["category"];
      }
    | {
        source: "subscription";
        category: Extract<
          NotificationEntry,
          { source: "subscription" }
        >["category"];
      }
    | {
        source: "loan";
        loanType: Extract<NotificationEntry, { source: "loan" }>["loanType"];
      }
  );

export function collectNotificationEntries(
  sources: NotificationSources,
): NotificationEntry[] {
  const entries: NotificationEntry[] = [];
  const append = (
    identity: NotificationIdentity,
    alert?: { kind: AlertDeliveryKind | null; custom?: CustomAlertDraft },
  ) => {
    if (alert?.kind === "email") {
      // Email timing belongs to the backend; never invent an alarmTime or countdown.
      entries.push({
        ...identity,
        id: JSON.stringify([identity.source, identity.parentId, "default"]),
        rowId: null,
        date: null,
        time: null,
        scheduledAt: null,
        message: "Default Email Alert",
        channels: ["Email"],
        defaultSchedule: true,
      });
    } else if (alert?.kind === "custom" && alert.custom) {
      const seen = new Set<string>();
      for (const row of alert.custom.rows) {
        const scheduledAt = getAlertRowTimestamp(row);
        if (
          seen.has(row.id) ||
          scheduledAt === null ||
          !row.message.trim() ||
          (!row.call && !row.sms && !row.email)
        )
          continue;
        seen.add(row.id);
        const channels: NotificationChannel[] = [];
        if (row.call) channels.push("Call");
        if (row.sms) channels.push("SMS");
        if (row.email) channels.push("Email");
        entries.push({
          ...identity,
          id: JSON.stringify([
            identity.source,
            identity.parentId,
            "custom",
            row.id,
          ]),
          rowId: row.id,
          date: row.date,
          time: row.time,
          scheduledAt,
          message: row.message,
          channels,
          defaultSchedule: false,
        });
      }
    }
  };
  sources.expenses
    .filter((entry) =>
      canManageTransactionAlerts("expense", entry.paymentMethod),
    )
    .forEach((entry) =>
      append(
        {
          source: "expense",
          parentId: entry.id,
          title: entry.name,
          category: entry.category,
        },
        entry.alert,
      ),
    );
  sources.products.forEach((entry) =>
    append(
      {
        source: "product",
        parentId: entry.id,
        title: entry.name,
        category: entry.category,
      },
      entry.alert,
    ),
  );
  sources.loans.forEach((entry) =>
    append(
      {
        source: "loan",
        parentId: entry.id,
        title: entry.loanName,
        loanType: entry.loanType,
      },
      entry.alert,
    ),
  );
  sources.subscriptions.forEach((entry) =>
    append(
      {
        source: "subscription",
        parentId: entry.id,
        title: entry.serviceName,
        category: entry.category,
      },
      entry.alert,
    ),
  );
  // Configured history remains visible; a past timestamp does not prove delivery.
  return entries.sort((a, b) => {
    if (a.scheduledAt === null)
      return b.scheduledAt === null ? a.id.localeCompare(b.id) : 1;
    if (b.scheduledAt === null) return -1;
    return b.scheduledAt - a.scheduledAt || a.id.localeCompare(b.id);
  });
}

export function getNotificationStats(entries: NotificationEntry[]) {
  return entries.reduce(
    (stats, entry) => {
      stats.total++;
      if (entry.channels.includes("Call")) stats.call++;
      if (entry.channels.includes("SMS")) stats.sms++;
      if (entry.channels.includes("Email")) stats.email++;
      return stats;
    },
    { total: 0, call: 0, sms: 0, email: 0 },
  );
}

export function groupNotificationEntries(
  entries: NotificationEntry[],
  search: string,
  expanded: NotificationSource[],
  collapsed: NotificationSource[],
): NotificationSection[] {
  const term = search.trim().toLowerCase();
  return NOTIFICATION_GROUPS.flatMap((group) => {
    const matches = entries.filter(
      (entry) =>
        entry.source === group.key &&
        (!term || entry.title.toLowerCase().includes(term)),
    );
    return matches.length
      ? [
          {
            key: group.key,
            title: group.title,
            total: matches.length,
            data: collapsed.includes(group.key)
              ? []
              : expanded.includes(group.key)
                ? matches
                : matches.slice(0, 4),
          },
        ]
      : [];
  });
}
