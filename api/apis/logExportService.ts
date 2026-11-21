// Explicit-download reads reuse the Log endpoints/filters, independent of Overview and loaded pages.
import { getIncomes } from "./incomeService";
import { getExpenses } from "./expenseService";
import { getProducts } from "./productService";
import { getSubscriptions } from "./subscriptionService";
import { getLoanCollection, loanRecord } from "./loanService";
import { filterLoanEntries } from "@/utils/loan";
import type { IncomeLogFilters } from "@/types/Income";
import type { IncomeRecord } from "@/utils/incomeApi";
import type { ExpenseRecord } from "./expenseService";
import type { ProductRecord } from "./productService";
import type { SubscriptionRecord } from "./subscriptionService";
import type { LoanRecord } from "./loanService";
export type LogEntity =
  | "Income"
  | "Expense"
  | "Product"
  | "Subscription"
  | "Loan";
export type ExportRecord =
  | IncomeRecord
  | ExpenseRecord
  | ProductRecord
  | SubscriptionRecord
  | LoanRecord;

function assertActive(signal: AbortSignal) {
  if (signal.aborted) throw Error("Export cancelled.");
}
function uniqueRows<T>(rows: T[], id: (row: T) => string, account: string) {
  const unique = new Map<string, T>();
  for (const row of rows) {
    const owner = (row as { userId?: string }).userId;
    if (!id(row) || (owner && owner !== account))
      throw Error("Invalid export record owner or identity.");
    unique.set(id(row), row);
  }
  return [...unique.values()];
}
// The total counts raw documents, not distinct IDs. Stop by raw count; fail rather than save a partial export.
export async function collectExportPages<T>(
  read: (page: number) => Promise<{ rows: T[]; total: number }>,
  id: (row: T) => string,
  account: string,
  signal: AbortSignal,
) {
  const rows: T[] = [];
  let expected: number | undefined;
  for (let page = 1; page <= 1000; page++) {
    assertActive(signal);
    const result = await read(page);
    assertActive(signal);
    if (
      !Number.isSafeInteger(result.total) ||
      result.total < 0 ||
      (expected !== undefined && expected !== result.total)
    )
      throw Error("Log data changed during export. Please retry.");
    expected = result.total;
    rows.push(...result.rows);
    if (rows.length > expected)
      throw Error("Log data changed during export. Please retry.");
    if (rows.length === expected) return uniqueRows(rows, id, account);
    if (!result.rows.length)
      throw Error("The complete Log could not be loaded. Please retry.");
  }
  throw Error("This Log is too large for one export.");
}
export async function getLogExportRecords(
  entity: LogEntity,
  account: string,
  filters: IncomeLogFilters,
  search: string,
  signal: AbortSignal,
): Promise<ExportRecord[]> {
  const params = {
    startDate: filters.startDate,
    endDate: filters.endDate,
    categories: filters.categories.join(","),
    transactionMethods: filters.method,
    searchText: search,
    page: 1,
    limit: 100,
  };
  assertActive(signal);
  if (entity === "Loan") {
    const rows = await getLoanCollection(account, signal);
    assertActive(signal);
    // Exactly the current Loan Log predicate; no broken backend date branch or collapsed-group truncation.
    const selected = filterLoanEntries(rows.map(loanRecord), filters, search);
    const originals = new Map(rows.map((row) => [row.loanId, row]));
    return uniqueRows(
      selected.map((row) => originals.get(row.id)!),
      (row) => row.loanId,
      account,
    );
  }
  if (entity === "Income") {
    const data = await getIncomes(account, params, signal);
    assertActive(signal);
    if (data.incomesWithoutLimit.length !== data.totalIncome)
      throw Error("The complete Income Log could not be loaded.");
    return uniqueRows(data.incomesWithoutLimit, (row) => row.incomeId, account);
  }
  if (entity === "Expense") {
    const data = await getExpenses(
      account,
      { ...params, noLimit: true },
      signal,
    );
    assertActive(signal);
    if (data.expensesWithoutLimit.length !== data.totalExpenses)
      throw Error("The complete Expense Log could not be loaded.");
    return uniqueRows(
      data.expensesWithoutLimit,
      (row) => row.expenseId,
      account,
    );
  }
  if (entity === "Product")
    return collectExportPages(
      async (page) => {
        const data = await getProducts(account, { ...params, page }, signal);
        return { rows: data.products, total: data.totalProducts };
      },
      (row) => row.productId,
      account,
      signal,
    );
  return collectExportPages(
    async (page) => {
      const data = await getSubscriptions(account, { ...params, page }, signal);
      return { rows: data.subscription, total: data.totalSubscriptions };
    },
    (row) => row.subscriptionId,
    account,
    signal,
  );
}
