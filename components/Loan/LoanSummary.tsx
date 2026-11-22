// Read-only Loan fields shared by Review and future Details; no repayment math is invented.
import type { LoanAlertSetup, LoanDraft } from "@/types/Loan";
import { LOAN_CYCLE_OPTIONS, LOAN_TYPE_OPTIONS } from "@/utils/constants/loan";
import { parseDateOnly } from "@/utils/date";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { getLoanAlertLabel } from "@/utils/loan";
import { Text, View } from "react-native";

const formatDate = (value: string) =>
  parseDateOnly(value)?.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }) ?? "—";

export default function LoanSummary({
  draft,
  alert,
  title = "Loan Review",
}: {
  draft: LoanDraft;
  alert: LoanAlertSetup;
  title?: string;
}) {
  const formatIncomeAmount = useAccountMoney();
  const rows = [
    { label: "Loan Name:", value: draft.loanName },
    // Figma repeats Loan Name for this row; use the actual Loan Type label.
    {
      label: "Loan Type:",
      value:
        LOAN_TYPE_OPTIONS.find((item) => item.id === draft.loanType)?.name ??
        "—",
    },
    {
      label: "Loan Amount:",
      value: formatIncomeAmount(Number(draft.totalLoanAmount)),
    },
    ...(draft.loanType === "instalment"
      ? [
          {
            label: "Loan Paid:",
            value: formatIncomeAmount(Number(draft.paidAmount || 0)),
          },
          {
            label: "Installment Amount:",
            value: formatIncomeAmount(Number(draft.instalmentAmount)),
          },
        ]
      : [
          {
            label: "Interest Percentage:",
            value: `${Number(draft.interestPercentage)}%`,
          },
        ]),
    {
      label: "Installment Cycle:",
      value:
        LOAN_CYCLE_OPTIONS.find((item) => item.id === draft.installmentCycle)
          ?.name ?? "—",
    },
    {
      label: "Next Installment Date:",
      value: formatDate(draft.nextPaymentDate),
    },
    { label: "End Date:", value: formatDate(draft.endDate) },
    { label: "Alert Manager:", value: getLoanAlertLabel(alert) },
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
