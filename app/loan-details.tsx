import TransactionDetailsEntry from "@/components/Transactions/TransactionDetailsEntry";
/* eslint-disable @typescript-eslint/no-require-imports -- Prepare bundled content after shell frames. */
const load = () => {
  return (
    require("@/components/Transactions/details/LoanDetailsContent") as typeof import("@/components/Transactions/details/LoanDetailsContent")
  ).default;
};
/* eslint-enable @typescript-eslint/no-require-imports */
export default function LoanDetailsRoute() {
  return (
    <TransactionDetailsEntry
      title="Loan Details"
      fallback="/loan"
      load={load}
    />
  );
}
