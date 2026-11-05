// Income adapter retains the shared row geometry, artwork and action measurement.
import TransactionLogRow from "@/components/Transactions/TransactionLogRow";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import type { IncomeEntry } from "@/types/Income";
import type { LayoutRectangle } from "react-native";
export default function IncomeLogRow({
  entry,
  onActions,
}: {
  entry: IncomeEntry;
  onActions: (entry: IncomeEntry, anchor: LayoutRectangle) => void;
}) {
  return (
    <TransactionLogRow
      title={entry.source.name}
      date={entry.date}
      amount={entry.amount}
      icon={<IncomeSourceIcon source={entry.source} />}
      onActions={(anchor) => onActions(entry, anchor)}
    />
  );
}
