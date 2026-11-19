import { Image } from "expo-image";
import { View } from "react-native";
// Adapts Expense fields to the accepted reusable Review/Details summary layout.
import IncomeSummary from "@/components/Income/IncomeSummary";
import type { ExpenseDraft } from "@/types/Transaction";
export default function ExpenseSummary({
  title,
  draft,
}: {
  title: string;
  draft: ExpenseDraft;
}) {
  return (
    <View>
      <IncomeSummary
        title={title}
        name={draft.name}
        amount={`$${draft.amount.trim()}`}
        date={draft.date}
        sourceLabel="Categories:"
        source={draft.category}
        event={draft.event}
        paymentMethod={draft.paymentMethod}
        transactionId={
          draft.paymentMethod === "Cash" ? undefined : draft.transactionId
        }
        notes={draft.notes}
      />
      {draft.image?.uri && (
        <Image
          accessibilityLabel="Expense receipt"
          source={{ uri: draft.image.uri }}
          style={{ width: "100%", height: 180, marginTop: 16 }}
          contentFit="contain"
        />
      )}
    </View>
  );
}
