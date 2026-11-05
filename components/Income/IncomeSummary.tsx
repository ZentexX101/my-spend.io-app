// Shared financial summary layout; optional Expense rows leave Income unchanged.
import { parseDateOnly } from "@/utils/date";
import { Text, View } from "react-native";

interface IncomeSummaryProps {
  title: string;
  name?: string;
  sourceLabel?: string;
  event?: string;
  transactionId?: string;
  dateLabel?: string;
  amount: string;
  date: string;
  source: string;
  paymentMethod: string;
  notes: string;
}

export default function IncomeSummary({
  title,
  name,
  sourceLabel = "Source:",
  event,
  transactionId,
  dateLabel = "Date:",
  amount,
  date,
  source,
  paymentMethod,
  notes,
}: IncomeSummaryProps) {
  const rows = [
    ...(name !== undefined
      ? [{ id: "name", label: "Expense Name:", value: name }]
      : []),
    { id: "amount", label: "Amount:", value: amount },
    {
      id: "date",
      label: dateLabel,
      value:
        parseDateOnly(date)?.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }) ?? "—",
    },
    { id: "source", label: sourceLabel, value: source },
    ...(event !== undefined
      ? [{ id: "event", label: "Event:", value: event || "—" }]
      : []),
    { id: "method", label: "Payment Method:", value: paymentMethod || "—" },
    ...(transactionId !== undefined
      ? [
          {
            id: "reference",
            label: "Transaction ID:",
            value: transactionId || "—",
          },
        ]
      : []),
  ];
  return (
    <View className="gap-2">
      <View className="rounded-2xl bg-inputField px-3 py-4">
        <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          {title}
        </Text>
        {rows.map((row, index) => (
          <View
            key={row.id}
            className={`min-h-[34px] flex-row items-start gap-3 py-2 ${index < rows.length - 1 ? "mb-2" : ""}`}
          >
            <Text className="flex-1 font-PlusJakartaSans-Regular text-sm text-primaryGray">
              {row.label}
            </Text>
            <Text className="flex-1 text-right font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
              {row.value}
            </Text>
          </View>
        ))}
      </View>
      <View className="rounded-xl bg-inputField px-3 py-4">
        <Text className="mb-2 font-PlusJakartaSans-Regular text-sm text-primaryGray">
          Notes:
        </Text>
        <Text className="font-PlusJakartaSans-SemiBold text-sm leading-5 text-primaryBlack">
          {notes.trim() || "—"}
        </Text>
      </View>
    </View>
  );
}
