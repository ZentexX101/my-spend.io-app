// Saved record PDFs use data, never a screenshot or a renamed image.
import type { IncomeEntry } from "@/types/Income";
import type { ExpenseEntry } from "@/types/Expense";
import type { ProductEntry } from "@/types/Product";
import type { LoanEntry } from "@/types/Loan";
import type { SubscriptionEntry } from "@/types/Subscription";
import { createMoneyFormatter } from "./money";
import { exportFile } from "./exportFile";
import * as FileSystem from "expo-file-system/legacy";

export type DetailRecord =
  | { kind: "Income"; entry: IncomeEntry }
  | { kind: "Expense"; entry: ExpenseEntry }
  | { kind: "Product"; entry: ProductEntry }
  | { kind: "Loan"; entry: LoanEntry }
  | { kind: "Subscription"; entry: SubscriptionEntry };

function recordRows(
  record: DetailRecord,
  currency: string,
): [string, string][] {
  const money = createMoneyFormatter(currency);
  switch (record.kind) {
    case "Income": {
      const e = record.entry;
      return [
        ["Amount", money(e.amount)],
        ["Date received", e.date],
        ["Source", e.source.name],
        ["Payment method", e.paymentMethod],
        ["Notes", e.notes],
      ];
    }
    case "Expense": {
      const e = record.entry;
      return [
        ["Description", e.name],
        ["Amount", money(e.amount)],
        ["Date", e.date],
        ["Category", e.category.name],
        ["Event", e.event],
        ["Payment method", e.paymentMethod],
        ["Transaction ID", e.transactionId],
        ["Notes", e.notes],
      ];
    }
    case "Product": {
      const e = record.entry;
      return [
        ["Product name", e.name],
        ["Purchase price", money(e.price)],
        ["Category", e.category.name],
        ["Shop details", e.shopDetails],
        ["Payment method", e.paymentMethod],
        ["Warranty start date", e.warrantyStartDate],
        ["Warranty end date", e.warrantyEndDate],
      ];
    }
    case "Loan": {
      const e = record.entry;
      return [
        ["Loan name", e.loanName],
        ["Loan type", e.loanType === "instalment" ? "Installment" : "Interest"],
        ["Loan amount", money(e.totalLoanAmount)],
        ...(e.loanType === "instalment"
          ? ([
              ["Loan paid", money(e.paidAmount)],
              [
                "Installment amount",
                e.instalmentAmount === undefined
                  ? "—"
                  : money(e.instalmentAmount),
              ],
            ] as [string, string][])
          : ([
              [
                "Interest percentage",
                e.interestPercentage === undefined
                  ? "—"
                  : `${e.interestPercentage}%`,
              ],
            ] as [string, string][])),
        ["Installment cycle", e.installmentCycle],
        ["Next payment date", e.nextPaymentDate],
        ["End date", e.endDate],
      ];
    }
    case "Subscription": {
      const e = record.entry;
      return [
        ["Service name", e.serviceName],
        ["Amount", money(e.amount)],
        ["Category", e.category.name],
        ["Billing frequency", e.billingFrequency],
        ["Start date", e.startDate],
        ["Next billing date", e.nextBillingDate],
        ["End date", e.endDate],
        ["Payment method", e.paymentMethod],
      ];
    }
  }
}

export function detailPdfRows(
  record: DetailRecord,
  currency: string,
): [string, string][] {
  const rows = recordRows(record, currency);
  if (record.kind !== "Income" && record.entry.alert) {
    const kind = record.entry.alert.kind;
    rows.push([
      "Alert manager",
      kind === "custom"
        ? "Custom alert"
        : kind === "email"
          ? "Default alert"
          : "No alert selected",
    ]);
  }
  if (
    (record.kind === "Product" || record.kind === "Subscription") &&
    (record.entry.paymentMethod === "Credit Card" ||
      record.entry.paymentMethod === "Debit Card")
  ) {
    rows.push(["Last 3 digits of card", record.entry.cardLastDigits || "—"]);
  }
  return rows;
}

const escapeText = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function detailPdfHtml(record: DetailRecord, currency: string) {
  const title =
    record.kind === "Product" ? "Warranty Details" : `${record.kind} Details`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{margin:36px}body{font:13px sans-serif;color:#212121}h1{font-size:22px}.brand{font-size:24px;color:#00553c;font-weight:bold}table{width:100%;border-collapse:collapse;table-layout:fixed}td{border-bottom:1px solid #ddd;padding:12px 8px;overflow-wrap:anywhere;white-space:pre-wrap;vertical-align:top}td:first-child{width:35%;color:#545454}tr{break-inside:avoid}footer{margin-top:24px;color:#545454;font-size:10px}</style></head><body><p class="brand">MySpend.io</p><h1>${title}</h1><p>Record: ${escapeText(record.entry.id)}</p><table>${detailPdfRows(
    record,
    currency,
  )
    .map(
      ([label, value]) =>
        `<tr><td>${escapeText(label)}</td><td>${escapeText(value || "—")}</td></tr>`,
    )
    .join(
      "",
    )}</table><footer>Generated: ${escapeText(new Date().toISOString())}<br>Downloaded from MySpend.io</footer></body></html>`;
}

export async function exportDetailPdf(
  record: DetailRecord,
  currency: string,
  assertCurrent: () => void,
  onStage: (stage: string) => void = () => {},
) {
  let uri: string | undefined;
  try {
    assertCurrent();
    onStage("pdf_generation");
    const Print = await import("expo-print");
    assertCurrent();
    uri = (
      await Print.printToFileAsync({
        html: detailPdfHtml(record, currency),
        base64: false,
      })
    ).uri;
    assertCurrent();
    onStage("file_save");
    const name = `${record.kind}_${record.entry.id}`.replace(
      /[^a-z0-9_-]/gi,
      "-",
    );
    return await exportFile(
      uri,
      `${name}.pdf`,
      "application/pdf",
      assertCurrent,
    );
  } finally {
    if (uri)
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
        () => undefined,
      );
  }
}
