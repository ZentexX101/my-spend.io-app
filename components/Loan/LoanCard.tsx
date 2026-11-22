// Shared Loan log/upcoming card; amounts/progress come from saved session records.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import type { LoanEntry } from "@/types/Loan";
import { LOAN_CYCLE_OPTIONS, LOAN_TYPE_OPTIONS } from "@/utils/constants/loan";
import { parseDateOnly } from "@/utils/date";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import {
  getLoanChannels,
  getLoanNextPaymentAmount,
  getLoanPaidPercent,
  isLoanCompleted,
} from "@/utils/loan";
import { useRef } from "react";
import { Text, View, type LayoutRectangle } from "react-native";

export default function LoanCard({
  entry,
  onActions,
  upcoming = false,
}: {
  entry: LoanEntry;
  onActions: (anchor: LayoutRectangle) => void;
  upcoming?: boolean;
}) {
  const formatIncomeAmount = useAccountMoney();
  const action = useRef<View>(null);
  const completed = isLoanCompleted(entry);
  const progress = getLoanPaidPercent(entry);
  const amount = getLoanNextPaymentAmount(entry);
  const date =
    parseDateOnly(entry.nextPaymentDate)?.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? "—";
  const cycle =
    LOAN_CYCLE_OPTIONS.find((item) => item.id === entry.installmentCycle)
      ?.name ?? "—";
  const type =
    LOAN_TYPE_OPTIONS.find((item) => item.id === entry.loanType)?.name ??
    "Loan";

  return (
    <View className="mb-2 rounded-lg border border-inputFieldBorder bg-white p-3">
      <View className="flex-row items-start justify-between">
        <View className="min-w-0 flex-1 gap-2">
          <Text
            className={`font-PlusJakartaSans-Regular text-[10px] ${upcoming ? "text-primaryGreen" : "text-primaryGray"}`}
          >
            Next Payment Date: {date}
          </Text>
          {!upcoming && (
            <View className="flex-row flex-wrap gap-1">
              {getLoanChannels(entry.alert).map((channel) => (
                <View
                  key={channel}
                  className={`rounded px-1.5 py-0.5 ${channel === "SMS" ? "bg-alertSmsBackground" : channel === "Call" ? "bg-alertCallBackground" : "bg-productActiveBackground"}`}
                >
                  <Text
                    className={`font-PlusJakartaSans-Regular text-[8px] ${channel === "SMS" ? "text-alertSmsText" : channel === "Call" ? "text-alertCallText" : "text-productActiveText"}`}
                  >
                    {channel}
                  </Text>
                </View>
              ))}
              <View
                className={`rounded px-1.5 py-0.5 ${completed ? "bg-lightPrimaryGreen" : "bg-productActiveBackground"}`}
              >
                <Text
                  className={`font-PlusJakartaSans-Regular text-[8px] ${completed ? "text-primaryGreen" : "text-productActiveText"}`}
                >
                  {completed ? "Completed ✓" : "Ongoing"}
                </Text>
              </View>
            </View>
          )}
        </View>
        <View ref={action} collapsable={false}>
          <IncomeIconButton
            appearance="plain"
            icon="ellipsis-vertical"
            iconSize={16}
            label={`Actions for ${entry.loanName} loan`}
            onPress={() =>
              action.current?.measureInWindow((x, y, width, height) =>
                onActions({ x, y, width, height }),
              )
            }
          />
        </View>
      </View>
      {entry.loanType === "instalment" && (
        <View className="mb-3 mt-2 gap-1.5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="rounded bg-lightPrimaryGreen px-1.5 py-0.5 font-PlusJakartaSans-Regular text-[9px] text-primaryGreen">
              Paid {formatIncomeAmount(entry.paidAmount)}
            </Text>
            <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
              Out of {formatIncomeAmount(entry.totalLoanAmount)}
            </Text>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`${entry.loanName} principal repaid`}
            accessibilityValue={{
              min: 0,
              max: 100,
              now: progress,
              text: `${Math.round(progress)}% paid`,
            }}
            className="h-1.5 overflow-hidden rounded-full bg-lightPrimaryGreen"
          >
            <View
              className="h-full rounded-full bg-primaryGreen"
              style={{ width: `${progress}%` }}
            />
          </View>
        </View>
      )}
      <View className="mt-1 flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
            {entry.loanName}
          </Text>
          {!upcoming && (
            <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
              Loan Type: {type}
            </Text>
          )}
          <Text className="font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
            {cycle} Based
          </Text>
        </View>
        <View className="max-w-[48%] items-end gap-1">
          <Text className="text-right font-PlusJakartaSans-medium-500 text-base text-primaryBlack">
            {amount === null ? "—" : formatIncomeAmount(amount)}
          </Text>
          <Text className="text-right font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
            Next Payment Amount
          </Text>
          {entry.loanType === "interest" && (
            <Text className="text-right font-PlusJakartaSans-Regular text-[9px] text-primaryGray">
              Loan {formatIncomeAmount(entry.totalLoanAmount)}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
