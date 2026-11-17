// Include report code in the initial Metro bundle, but evaluate it only on demand.
// Components still mount lazily; this avoids a first-visit development chunk fetch.


export async function loadIncomeReportModule() {
  // A static require is intentional: import() would create another lazy bundle.
  const report =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("@/components/Reports/IncomeReportPage") as typeof import("@/components/Reports/IncomeReportPage");
  return report;
}

export async function loadExpenseReportModule() {
  const report =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("@/components/Reports/ExpenseReportPage") as typeof import("@/components/Reports/ExpenseReportPage");
  return report;
}

export async function loadProductReportModule() {
  const report =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("@/components/Reports/ProductReportPage") as typeof import("@/components/Reports/ProductReportPage");
  return report;
}

export async function loadSubscriptionReportModule() {
  const report =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("@/components/Reports/SubscriptionReportPage") as typeof import("@/components/Reports/SubscriptionReportPage");
  return report;
}
