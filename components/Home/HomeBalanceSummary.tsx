// Displays the income and expense cards that overlap the Home header.
import Svg, { Path } from "react-native-svg";
import { Text, View } from "react-native";
import LoadingDots from "@/components/ui/LoadingDots";

type SummaryVariant = "income" | "expense";

interface SummaryCardProps {
  label: string;
  amount: string;
  variant: SummaryVariant;
  loading?: boolean;
}

const SummaryChart = ({ variant }: { variant: SummaryVariant }) => {
  if (variant === "income") {
    const incomePath =
      "M0 28 C7 18 13 12 20 13 C27 15 31 4 40 4 C49 0 56 4 62 8 C65 10 67 12 68 14";

    return (
      <Svg width={68} height={28} viewBox="0 0 68 28">
        <Path d={`${incomePath} V28 H0 Z`} fill="#E5F7F0" />
        <Path d={incomePath} stroke="#00A46B" strokeWidth={1.2} fill="none" />
      </Svg>
    );
  }

  const expensePath =
    "M0 2 C7 10 13 17 21 19 C31 21 36 14 45 13 C54 15 61 10 68 10";

  return (
    <Svg width={68} height={40} viewBox="0 0 68 40">
      <Path d={`${expensePath} V40 H0 Z`} fill="#FEE9E8" />
      <Path d={expensePath} stroke="#E61C1C" strokeWidth={1.2} fill="none" />
    </Svg>
  );
};

const SummaryCard = ({ label, amount, variant, loading }: SummaryCardProps) => {
  const amountColor =
    variant === "income" ? "text-primaryGreen" : "text-[#E61C1C]";

  const chartPosition = "absolute bottom-0 right-0";

  return (
    <View className="relative min-h-[92px] flex-1 overflow-hidden rounded-lg border border-inputFieldBorder bg-white px-[12px] py-[12px]">
      <Text className="z-10 font-PlusJakartaSans-Regular text-[12px] leading-[22px] text-[#3A3F3F]">
        {label}
      </Text>

      {loading ? (
        <View className="mt-[6px]">
          <LoadingDots label={`Loading ${label.toLowerCase()}`} />
        </View>
      ) : (
        <Text
          className={`z-10 mt-[6px] font-PlusJakartaSans-SemiBold text-[16px] leading-[24px] tracking-[-0.8px] ${amountColor}`}
        >
          {amount}
        </Text>
      )}

      <View pointerEvents="none" className={chartPosition}>
        <SummaryChart variant={variant} />
      </View>
    </View>
  );
};

interface HomeBalanceSummaryProps {
  income: string;
  incomeLoading?: boolean;
  expenseLoading?: boolean;
  expense: string;
}

const HomeBalanceSummary = ({
  income,
  expense,
  incomeLoading,
  expenseLoading,
}: HomeBalanceSummaryProps) => {
  return (
    <View className="flex-row gap-3">
      <SummaryCard
        loading={incomeLoading}
        label="Income"
        amount={income}
        variant="income"
      />
      <SummaryCard
        loading={expenseLoading}
        label="Expense"
        amount={expense}
        variant="expense"
      />
    </View>
  );
};

export default HomeBalanceSummary;
