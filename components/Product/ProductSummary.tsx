// Shares the same warranty field presentation between Review and saved Details.
import type { AlertDeliveryKind } from "@/types/Alert";
import type { ProductDraft } from "@/types/Product";
import { getReminderChannels, type ReminderSetup } from "@/utils/reminder";
import { parseDateOnly } from "@/utils/date";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { isProductCardMethod } from "@/utils/validators/productValidator";
import { Text, View } from "react-native";

function formatDate(value: string): string {
  return (
    parseDateOnly(value)?.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? "—"
  );
}

export default function ProductSummary({
  title = "Warranty Review",
  draft,
  alertKind,
  alert,
  compact = false,
}: {
  title?: string;
  draft: ProductDraft;
  alertKind: AlertDeliveryKind | null;
  alert?: ReminderSetup;
  compact?: boolean;
}) {
  const formatIncomeAmount = useAccountMoney();
  const rows = [
    { label: "Product Name:", value: draft.name },
    {
      label: "Purchase Price:",
      value: formatIncomeAmount(Number(draft.price)),
    },
    { label: "Categories:", value: draft.category },
    { label: "Shop details:", value: draft.shopDetails || "—" },
    { label: "Payment Method:", value: draft.paymentMethod || "—" },
    ...(isProductCardMethod(draft.paymentMethod)
      ? [
          {
            label: "Last 3 Digits Of Card:",
            value: draft.cardLastDigits || "—",
          },
        ]
      : []),
    {
      label: "Warranty Start Date:",
      value: formatDate(draft.warrantyStartDate),
    },
    { label: "Warranty End Date:", value: formatDate(draft.warrantyEndDate) },
    {
      label: "Alert Manager:",
      value:
        alertKind === "custom"
          ? alert
            ? `Alerts (${getReminderChannels(alert).join(" & ")})`
            : "Custom Alert"
          : alertKind === "email"
            ? "Default Alert"
            : "No alert selected",
    },
  ];

  return (
    <View
      className={`rounded-2xl bg-inputField px-3 ${compact ? "py-3" : "py-4"}`}
    >
      <Text
        accessibilityRole="header"
        className={`${compact ? "mb-2" : "mb-3"} font-PlusJakartaSans-SemiBold text-base text-primaryBlack`}
      >
        {title}
      </Text>
      {rows.map((row, index) => (
        <View
          key={row.label}
          className={`flex-row items-start gap-3 ${compact ? "min-h-[30px] py-1.5" : "min-h-[34px] py-2"} ${index < rows.length - 1 ? (compact ? "mb-1.5" : "mb-2") : ""}`}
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
