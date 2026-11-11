// Pure Expense preview adapters: no network calls, persistence or invented API fields.
import type {
  ExpenseCategoryOption,
  ExpenseEntry,
  ExpenseOverviewData,
} from "@/types/Expense";
import type { IncomeEntry, IncomeLogFilters } from "@/types/Income";
import type { ExpenseDraft } from "@/types/Transaction";
import { parseDateOnly } from "@/utils/date";
import { canManageTransactionAlerts } from "@/utils/alert";
import { applyReminderChange, type ReminderChange } from "@/utils/reminder";

// Save financial edits and reminder changes together, only after explicit removal.
export function applyExpenseEdit(
  entry: ExpenseEntry,
  draft: ExpenseDraft,
  categories: ExpenseCategoryOption[],
  reminderChange?: ReminderChange,
): ExpenseEntry {
  const alert = reminderChange
    ? applyReminderChange(entry.alert, reminderChange)
    : entry.alert;
  const eligible = canManageTransactionAlerts("expense", draft.paymentMethod);
  if (!eligible && alert?.kind != null)
    throw new Error(
      "Remove Credit Card reminders before changing the payment method.",
    );
  return {
    ...applyExpenseDraft(entry, draft, categories),
    alert: eligible ? alert : { kind: null },
  };
}

export function expenseEntryToDraft(entry: ExpenseEntry): ExpenseDraft {
  return {
    name: entry.name,
    amount: String(entry.amount),
    date: entry.date,
    category: entry.category.name,
    event: entry.event,
    paymentMethod: entry.paymentMethod,
    transactionId: entry.transactionId,
    notes: entry.notes,
  };
}

// Call only after validation. Unchanged categories retain their remote/local artwork.
export function applyExpenseDraft(
  entry: ExpenseEntry,
  draft: ExpenseDraft,
  categories: ExpenseCategoryOption[],
): ExpenseEntry {
  const name = draft.category.trim();
  const category =
    entry.category.name === name
      ? entry.category
      : (categories.find((item) => item.name === name) ?? { id: name, name });
  return {
    ...entry,
    name: draft.name.trim(),
    amount: Number(draft.amount),
    date: draft.date,
    category,
    event: draft.event.trim(),
    paymentMethod: draft.paymentMethod,
    transactionId:
      draft.paymentMethod === "Cash" ? "" : draft.transactionId.trim(),
    notes: draft.notes.trim(),
  };
}

export function filterExpenseEntries(
  entries: ExpenseEntry[],
  filters: IncomeLogFilters,
  search: string,
): ExpenseEntry[] {
  const query = search.trim().toLowerCase();
  return entries
    .filter(
      (entry) =>
        parseDateOnly(entry.date) &&
        (!query ||
          [
            entry.name,
            entry.category.name,
            entry.event,
            entry.paymentMethod,
            entry.transactionId,
            entry.notes,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)) &&
        (!filters.startDate || entry.date >= filters.startDate) &&
        (!filters.endDate || entry.date <= filters.endDate) &&
        (!filters.categories.length ||
          filters.categories.includes(entry.category.name)) &&
        (filters.method === "Default" ||
          entry.paymentMethod === filters.method),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function buildExpensePreviewOverview(
  entries: ExpenseEntry[],
  incomes: IncomeEntry[],
  period: { startDate: string; endDate: string; label: string },
): ExpenseOverviewData {
  const included = entries.filter(
    (entry) => entry.date >= period.startDate && entry.date <= period.endDate,
  );
  const groups = new Map<
    string,
    ExpenseOverviewData["topCategories"][number]
  >();
  let expense = 0;
  for (const entry of included) {
    expense += entry.amount;
    const group = groups.get(entry.category.id);
    if (group) group.amount += entry.amount;
    else
      groups.set(entry.category.id, {
        category: entry.category,
        amount: entry.amount,
        changePercent: null,
      });
  }
  const income = incomes
    .filter(
      (entry) => entry.date >= period.startDate && entry.date <= period.endDate,
    )
    .reduce((sum, entry) => sum + entry.amount, 0);
  return {
    periodLabel: period.label,
    income,
    expense,
    balance: income - expense,
    topCategories: [...groups.values()].sort((a, b) => b.amount - a.amount),
  };
}
