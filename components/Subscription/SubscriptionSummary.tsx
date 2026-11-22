// Shared read-only Subscription fields for Review and Details; values never auto-renew.
import type {
  SubscriptionAlertSetup,
  SubscriptionDraft,
} from "@/types/Subscription";
import { BILLING_FREQUENCY_OPTIONS } from "@/utils/constants/subscription";
import { parseDateOnly } from "@/utils/date";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { getReminderChannels } from "@/utils/reminder";
import { Text, View } from "react-native";
const formatDate = (value: string) =>
  parseDateOnly(value)?.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }) ?? "—";
export default function SubscriptionSummary({
  draft,
  alert,
  title = "Subscription Review",
}: {
  draft: SubscriptionDraft;
  alert: SubscriptionAlertSetup;
  title?: string;
}) {
  const formatIncomeAmount = useAccountMoney();
  const rows = [
    { label: "Service Name:", value: draft.serviceName },
    {
      label: "Subscription Amount:",
      value: formatIncomeAmount(Number(draft.amount)),
    },
    { label: "Category:", value: draft.category },
    {
      label: "Billing Frequency:",
      value:
        BILLING_FREQUENCY_OPTIONS.find(
          (item) => item.id === draft.billingFrequency,
        )?.name ?? draft.billingFrequency,
    },
    { label: "Start Date:", value: formatDate(draft.startDate) },
    { label: "Next Billing Date:", value: formatDate(draft.nextBillingDate) },
    {
      label: "End Date:",
      value: draft.endDate ? formatDate(draft.endDate) : "Calculated on save",
    },
    { label: "Payment Method:", value: draft.paymentMethod || "—" },
    ...(draft.paymentMethod === "Credit Card"
      ? [
          {
            label: "Last 3 Digits of Card:",
            value: draft.cardLastDigits || "—",
          },
        ]
      : []),
    {
      label: "Alert Manager:",
      value:
        alert.kind === "email"
          ? "Default Alert"
          : alert.kind === "custom"
            ? `Alerts (${getReminderChannels(alert).join(" & ")})`
            : "No alert selected",
    },
  ];
  return (
    <View className="rounded-2xl bg-inputField px-3 py-4">
      <Text
        accessibilityRole="header"
        className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
      >
        {title}
      </Text>
      {rows.map((row, index) => (
        <View
          key={row.label}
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
  );
}
