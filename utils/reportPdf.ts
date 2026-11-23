import { createMoneyFormatter } from "./money";
// Fetch-confirmed JSON becomes a native PDF only on explicit export; preserve optional date-only bounds.
import {
  pdfData,
  reportRead,
  type ReportPdfData,
} from "@/api/apis/reportService";
import { parseDateOnly } from "./date";
import { exportFile } from "./exportFile";
import * as FileSystem from "expo-file-system/legacy";
import { Asset } from "expo-asset";
export function escapeReportText(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
export function reportDates(startDate: string, endDate: string) {
  if (
    (startDate && !parseDateOnly(startDate)) ||
    (endDate && !parseDateOnly(endDate)) ||
    (startDate && endDate && startDate > endDate)
  )
    throw Error(
      "Choose a valid date range: Start Date must not follow End Date.",
    );
  return { startDate, endDate };
}
export function reportHtml(
  data: ReportPdfData,
  start: string,
  end: string,
  currency: string,
  logo: string,
) {
  const text = escapeReportText;
  const formatMoney = createMoneyFormatter(currency);
  const money = (value: number) => text(formatMoney(value));
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{margin:36px}body{font:13px sans-serif;color:#222}img{width:180px}h1{font-size:22px}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{padding:10px;border:1px solid #ddd;overflow-wrap:anywhere;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}td:last-child{width:35%;text-align:right}</style></head><body><img alt="MySpend" src="${logo}"><h1>Income &amp; Expense Report</h1><p>Period: ${text(start || "First recorded date")} – ${text(end || "Unbounded")}</p><p>Total Income: ${money(data.totalIncome)}</p><h2>Expenses by Category</h2><table><thead><tr><th>Category</th><th>Expense</th></tr></thead><tbody>${data.expensesByCategory.map((r) => `<tr><td>${text(r.category)}</td><td>${money(r.totalExpense)}</td></tr>`).join("")}</tbody></table><p>Total Expense: ${money(data.expensesByCategory.reduce((sum, row) => sum + row.totalExpense, 0))}</p></body></html>`;
}
export async function exportReport(
  start: string,
  end: string,
  currency: string,
  signal: AbortSignal,
  isCurrent: () => boolean,
  onStage: (stage: string) => void = () => {},
) {
  onStage("report_request");
  const params = reportDates(start, end),
    data = pdfData(
      await reportRead("/user/income-expense-report-download", params, signal),
    );
  const check = () => {
    if (signal.aborted || !isCurrent())
      throw Error("Report export cancelled: account or screen changed.");
  };
  check();
  onStage("logo_load");
  const [asset] = await Asset.loadAsync(require("@/assets/logo2.png"));
  check();
  if (!asset.localUri) throw Error("Report logo could not load.");
  const base64 = await FileSystem.readAsStringAsync(asset.localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  onStage("native_module_load");
  const Print = await import("expo-print");
  check();
  let uri: string | undefined;
  try {
    onStage("pdf_generation");
    uri = (
      await Print.printToFileAsync({
        html: reportHtml(
          data,
          start,
          end,
          currency,
          "data:image/png;base64," + base64,
        ),
        base64: false,
      })
    ).uri;
    check();
    onStage("file_save");
    const result = await exportFile(
      uri,
      "Income-Expense-Report.pdf",
      "application/pdf",
      check,
    );
    onStage(result);
    return result;
  } finally {
    if (uri)
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
        () => undefined,
      );
  }
}
