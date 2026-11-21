// Website column meanings mapped to native wire DTOs; zero/date-only/Unicode are never truthy fallbacks.
import type { ExportRecord, LogEntity } from "@/api/apis/logExportService";
import type { IncomeRecord } from "./incomeApi";
import type { ExpenseRecord } from "@/api/apis/expenseService";
import type { ProductRecord } from "@/api/apis/productService";
import type { SubscriptionRecord } from "@/api/apis/subscriptionService";
import type { LoanRecord } from "@/api/apis/loanService";
import { parseDateOnly } from "./date";
type Cell = string | number | null | undefined;
function cell(value: Cell) {
  const text = String(value ?? "");
  // Keep user-entered formulas literal; numeric negatives remain numbers, not formulas.
  const safe =
    typeof value === "string" && /^[\s]*[=+@\-\t\r\n]/.test(text)
      ? "'" + text
      : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function logRecordsToCsv(
  entity: LogEntity,
  rows: ExportRecord[],
  account: string,
  currency: string,
) {
  const money = (amount: number) => {
    if (!Number.isFinite(amount)) throw Error("Invalid amount in export.");
    return `${currency} ${amount.toFixed(2)}`;
  };
  const date = (value?: string | null) => {
    if (!value) return "";
    const key = value.slice(0, 10);
    if (!parseDateOnly(key)) throw Error("Invalid date in export.");
    return key;
  };
  const columns: Record<LogEntity, string[]> = {
    Income: [
      "User ID",
      "Income ID",
      "Income Source",
      "Transaction Method",
      "description",
      "Amount",
      "Date",
    ],
    Expense: [
      "User ID",
      "Expense ID",
      "Expense Name",
      "Expense Source",
      "Event Type",
      "Transaction Method",
      "description",
      "Amount",
      "Date",
    ],
    Product: [
      "User ID",
      "Product ID",
      "Product Name",
      "Product Category",
      "Amount",
      "Purchase Date",
      "Warranty End Date",
      "description",
    ],
    Subscription: [
      "User ID",
      "Subscription ID",
      "Platform Name",
      "Subscription Category",
      "Payment Cycle",
      "Subscription Fee",
      "Start Date",
      "Next Payment Date",
    ],
    Loan: [
      "User ID",
      "Loan ID",
      "Loan Name",
      "Loan Type",
      "Total Loan Amount",
      "Paid Amount",
      "Installment Amount",
      "Next Payment Date",
      "Payment Cycle",
      "Interest Percentage",
      "description",
    ],
  };
  const values = rows.map((record): Cell[] => {
    switch (entity) {
      case "Income": {
        const r = record as IncomeRecord;
        return [
          account,
          r.incomeId,
          r.category,
          r.transactionMethod,
          r.description,
          money(r.amount),
          date(r.incomeDate),
        ];
      }
      case "Expense": {
        const r = record as ExpenseRecord;
        return [
          account,
          r.expenseId,
          r.expenseName,
          r.category,
          r.eventType,
          r.transactionMethod,
          r.description,
          money(r.amount),
          date(r.expenseDate),
        ];
      }
      case "Product": {
        const r = record as ProductRecord;
        return [
          account,
          r.productId,
          r.name,
          r.category,
          money(r.price),
          date(r.purchaseDate),
          date(r.warrantyEndDate),
          r.description,
        ];
      }
      case "Subscription": {
        const r = record as SubscriptionRecord;
        return [
          account,
          r.subscriptionId,
          r.platformName,
          r.category,
          r.paymentCycle,
          money(r.subscriptionFee),
          date(r.startDate),
          date(r.nextPaymentDate),
        ];
      }
      case "Loan": {
        const r = record as LoanRecord;
        return [
          account,
          r.loanId,
          r.loanName,
          r.loanType,
          r.totalLoanAmount,
          r.paidAmount,
          r.instalmentAmount,
          date(r.nextPaymentDate),
          r.paymentCycle,
          r.interestPercentage == null ? "" : `${r.interestPercentage} %`,
          r.description,
        ];
      }
    }
  });
  return (
    "\uFEFF" +
    [columns[entity], ...values]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
