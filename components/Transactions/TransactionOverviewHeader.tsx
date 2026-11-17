// Shares overview actions and routes supported entities to their report tab.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import {
  beginExpenseReportEntry,
  getExpenseReportEntryId,
  markExpenseReportEntry,
} from "@/utils/expenseReportEntryTiming";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { Text, View } from "react-native";

type OverviewEntity =
  | "Income"
  | "Expense"
  | "Product"
  | "Subscription"
  | "Loan"
  | "Notification";

const REPORT_TYPES = {
  Income: "income",
  Expense: "expense",
  Product: "product",
  Subscription: "subscription",
} as const;

export default function TransactionOverviewHeader({
  entity,
  title,
  periodLabel,
  onReports,
  onDateRange,
  onAdd,
}: {
  entity: OverviewEntity;
  title?: string;
  periodLabel: string;
  onReports: () => void;
  onDateRange: () => void;
  onAdd: () => void;
}) {
  const router = useRouter();
  const openingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      openingRef.current = false;
    }, []),
  );

  const openReports = () => {
    if (entity === "Loan" || entity === "Notification") {
      onReports();
      return;
    }

    if (openingRef.current) return;
    openingRef.current = true;

    if (entity === "Expense") {
      beginExpenseReportEntry();
      markExpenseReportEntry(getExpenseReportEntryId(), "dispatch router.push");
    }

    router.push({
      pathname: "/reports",
      params: { tab: REPORT_TYPES[entity] },
    });
    if (entity === "Expense")
      markExpenseReportEntry(getExpenseReportEntryId(), "router.push returned");
  };

  return (
    <View>
      <View className="flex-row items-center justify-between">
        <View className="min-w-0 flex-1 flex-row items-center">
          <Text className="shrink font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
            {title ?? `${entity} Overview`}
          </Text>
          <IncomeIconButton
            icon="open-outline"
            label={`Open ${entity} reports`}
            tone="green"
            onPress={openReports}
          />
        </View>

        <IncomeIconButton
          icon="calendar-outline"
          label="Change overview date range"
          onPress={onDateRange}
        />
        <IncomeIconButton
          icon="add"
          label={`Add ${entity.toLowerCase()}`}
          tone="solid"
          onPress={onAdd}
        />
      </View>

      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        {periodLabel}
      </Text>
    </View>
  );
}
