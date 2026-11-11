// Original office symbols match the Loan Type picker; their SVG geometry is preserved.
import InstallmentIcon from "@/assets/icons/transactions/loan-type-installment.svg";
import InterestIcon from "@/assets/icons/transactions/loan-type-interest.svg";
import type { LoanType } from "@/types/Loan";
import { View } from "react-native";

export default function LoanTypeIcon({ type }: { type: LoanType }) {
  return (
    <View className="h-5 w-5 items-center justify-center" pointerEvents="none">
      {type === "interest" ? <InterestIcon /> : <InstallmentIcon />}
    </View>
  );
}
