// One configured reminder: reuse category artwork and show channels, not delivery claims.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import LoanTypeIcon from "@/components/Transactions/LoanTypeIcon";
import type { NotificationEntry } from "@/types/Notification";
import { formatAlertTime } from "@/utils/alert";
import { parseDateOnly } from "@/utils/date";
import { Text, View } from "react-native";
import { useRef } from "react";

export default function NotificationRow({
  entry,
  onActions,
}: {
  entry: NotificationEntry;
  onActions: (button: View | null) => void;
}) {
  const action = useRef<View>(null);
  const date = entry.date
    ? parseDateOnly(entry.date)?.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : null;
  return (
    <View className="mb-2 flex-row items-center gap-2 rounded border border-inputFieldBorder bg-white py-2 pl-2">
      <View className="h-8 w-8 items-center justify-center">
        {entry.source === "expense" ? (
          <ExpenseCategoryIcon category={entry.category} />
        ) : entry.source === "product" ? (
          <ProductCategoryIcon category={entry.category} />
        ) : entry.source === "subscription" ? (
          <SubscriptionCategoryIcon category={entry.category} />
        ) : (
          <LoanTypeIcon type={entry.loanType} />
        )}
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text
          numberOfLines={2}
          className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack"
        >
          {entry.title}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          {entry.defaultSchedule
            ? "Default schedule"
            : `${date} · ${formatAlertTime(entry.time ?? "")}`}
        </Text>
      </View>
      <View className="max-w-[30%] flex-row flex-wrap justify-end gap-1">
        {entry.channels.map((channel) => (
          <View
            key={channel}
            className={`rounded px-2 py-0.5 ${channel === "Call" ? "bg-alertCallBackground" : channel === "SMS" ? "bg-alertSmsBackground" : "bg-notificationEmailBackground"}`}
          >
            <Text
              className={`font-PlusJakartaSans-Regular text-[8px] ${channel === "Call" ? "text-alertCallText" : channel === "SMS" ? "text-alertSmsText" : "text-incomeTotalText"}`}
            >
              {channel}
            </Text>
          </View>
        ))}
      </View>
      <View ref={action} collapsable={false}>
        <IncomeIconButton
          appearance="plain"
          icon="ellipsis-vertical"
          iconSize={16}
          label={`Actions for ${entry.title} reminder`}
          onPress={() => onActions(action.current)}
        />
      </View>
    </View>
  );
}
