import TransactionDetailsEntry from "@/components/Transactions/TransactionDetailsEntry";
/* eslint-disable @typescript-eslint/no-require-imports -- Prepare bundled content after shell frames. */
const load = () => {
  return (
    require("@/components/Transactions/details/ExpenseDetailsContent") as typeof import("@/components/Transactions/details/ExpenseDetailsContent")
  ).default;
};
/* eslint-enable @typescript-eslint/no-require-imports */
export default function ExpenseDetailsRoute() {
  return (
    <TransactionDetailsEntry
      title="Expense Details"
      fallback="/expense"
      load={load}
    />
  );
}
