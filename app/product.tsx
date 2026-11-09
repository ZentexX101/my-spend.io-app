// Opens Product Track through the shared skeleton entry.
import ProductScreen from "@/components/Product/ProductScreen";
import TransactionOverviewRoute from "@/components/Transactions/TransactionOverviewRoute";

export default function ProductRoute() {
  return (
    <TransactionOverviewRoute title="Product Track">
      <ProductScreen />
    </TransactionOverviewRoute>
  );
}
