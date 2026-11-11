// Adapts Product records and delivery badges to the shared transaction row.
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import AlertChannelBadges from "@/components/Transactions/AlertChannelBadges";
import type { ProductEntry } from "@/types/Product";
import { formatDateOnly } from "@/utils/date";
import type { LayoutRectangle } from "react-native";

export default function ProductLogRow({
  entry,
  onActions,
}: {
  entry: ProductEntry;
  onActions: (anchor: LayoutRectangle) => void;
}) {
  return (
    <TransactionLogRow
      entity="Product"
      title={entry.name}
      date={entry.warrantyStartDate}
      dateLabel={formatDateOnly(entry.warrantyStartDate)}
      amount={entry.price}
      icon={<ProductCategoryIcon category={entry.category} />}
      onActions={onActions}
      titleAccessory={<AlertChannelBadges alert={entry.alert} />}
    />
  );
}
