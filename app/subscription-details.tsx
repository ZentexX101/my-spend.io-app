import TransactionDetailsEntry from "@/components/Transactions/TransactionDetailsEntry";
/* eslint-disable @typescript-eslint/no-require-imports -- Prepare bundled content after shell frames. */
const load = () => {
  return (
    require("@/components/Transactions/details/SubscriptionDetailsContent") as typeof import("@/components/Transactions/details/SubscriptionDetailsContent")
  ).default;
};
/* eslint-enable @typescript-eslint/no-require-imports */
export default function SubscriptionDetailsRoute() {
  return (
    <TransactionDetailsEntry
      title="Subscription Details"
      fallback="/subscription"
      load={load}
    />
  );
}
