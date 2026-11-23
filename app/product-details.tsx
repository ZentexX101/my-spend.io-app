import TransactionDetailsEntry from "@/components/Transactions/TransactionDetailsEntry";
/* eslint-disable @typescript-eslint/no-require-imports -- Prepare bundled content after shell frames. */
const load = () => {
  return (
    require("@/components/Transactions/details/ProductDetailsContent") as typeof import("@/components/Transactions/details/ProductDetailsContent")
  ).default;
};
/* eslint-enable @typescript-eslint/no-require-imports */
export default function ProductDetailsRoute() {
  return (
    <TransactionDetailsEntry
      title="Warranty Details"
      fallback="/product"
      load={load}
    />
  );
}
