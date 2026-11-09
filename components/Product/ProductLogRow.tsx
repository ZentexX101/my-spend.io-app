// Adapts Product records and delivery badges to the shared transaction row.
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import type { ProductEntry } from "@/types/Product";
import { formatDateOnly } from "@/utils/date";
import { getProductChannels } from "@/utils/product";
import { Text, View, type LayoutRectangle } from "react-native";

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
      titleAccessory={
        <>
          {getProductChannels(entry).map((channel) => (
            <View
              key={channel}
              className={`rounded-full px-1.5 py-0.5 ${
                channel === "Call"
                  ? "bg-alertCallBackground"
                  : channel === "SMS"
                    ? "bg-alertSmsBackground"
                    : "bg-lightPrimaryGreen"
              }`}
            >
              <Text
                className={`font-PlusJakartaSans-Regular text-[8px] ${
                  channel === "Call"
                    ? "text-alertCallText"
                    : channel === "SMS"
                      ? "text-alertSmsText"
                      : "text-primaryGreen"
                }`}
              >
                {channel}
              </Text>
            </View>
          ))}
        </>
      }
    />
  );
}
