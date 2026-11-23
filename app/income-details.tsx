import TransactionDetailsEntry from "@/components/Transactions/TransactionDetailsEntry";
// Bundled module preparation happens after the initial shell renders.
/* eslint-disable @typescript-eslint/no-require-imports -- Prepare bundled content after shell frames. */
const load = () => {
  return (
    require("@/components/Transactions/details/IncomeDetailsContent") as typeof import("@/components/Transactions/details/IncomeDetailsContent")
  ).default;
};
/* eslint-enable @typescript-eslint/no-require-imports */
export default function IncomeDetailsRoute() {
  return (
    <TransactionDetailsEntry
      title="Income Details"
      fallback="/income"
      load={load}
    />
  );
}
