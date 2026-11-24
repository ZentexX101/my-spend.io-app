import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Displays grouped income sources above the form, with a shared scroll indicator.
import BusinessIcon from "@/assets/icons/transactions/income-source-business.svg";
import FreelanceIcon from "@/assets/icons/transactions/income-source-freelance.svg";
import InvestmentsIcon from "@/assets/icons/transactions/income-source-investments.svg";
import OthersIcon from "@/assets/icons/transactions/income-source-others.svg";
import RentalIcon from "@/assets/icons/transactions/income-source-rental.svg";
import SalaryListIcon from "@/assets/icons/transactions/income-source-salary-list.svg";
import SalaryFieldIcon from "@/assets/icons/transactions/income-source-salary.svg";
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import { groupTransactionOptions } from "@/utils/transactionOptions";
import type { IncomeSourceOption } from "@/types/Transaction";
import { Image } from "expo-image";
import { Text, View, type LayoutRectangle } from "react-native";

const LOCAL_ICONS = {
  salary: SalaryListIcon,
  investments: InvestmentsIcon,
  freelance: FreelanceIcon,
  business: BusinessIcon,
  rental: RentalIcon,
  others: OthersIcon,
};

interface IncomeSourceIconProps {
  source: IncomeSourceOption;
  size?: 16 | 32;
}

// Uses the same category imagery in both the field and dropdown.
export function IncomeSourceIcon({ source, size = 32 }: IncomeSourceIconProps) {
  const initialBackground = useCustomInitialBackground(
    "Income",
    source,
    !source.imageUrl && !source.iconKey,
  );
  const Icon = source.iconKey ? LOCAL_ICONS[source.iconKey] : undefined;
  const useSalaryFieldIcon = size === 16 && source.iconKey === "salary";

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full bg-inputField"
      style={{
        width: size,
        height: size,
        backgroundColor:
          !source.imageUrl && !Icon && !useSalaryFieldIcon
            ? initialBackground
            : source.color,
        boxShadow: source.insetShadow,
      }}
    >
      {source.imageUrl ? (
        <Image
          source={{ uri: source.imageUrl }}
          contentFit="contain"
          style={{ width: size, height: size }}
        />
      ) : useSalaryFieldIcon ? (
        <SalaryFieldIcon />
      ) : Icon ? (
        <View
          style={{
            width: 20,
            height: 20,
            transform: [{ scale: size === 16 ? 0.6 : 1 }],
          }}
        >
          <Icon />
        </View>
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-white">
          {source.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

interface IncomeSourcePickerProps {
  anchor: LayoutRectangle;
  viewportHeight: number;
  sources: IncomeSourceOption[];
  mostUsedNames: string[];
  selectedName: string;
  onSelect: (source: IncomeSourceOption) => void;
  onClose: () => void;
}

export default function IncomeSourcePicker({
  anchor,
  viewportHeight,
  sources,
  mostUsedNames,
  selectedName,
  onSelect,
  onClose,
}: IncomeSourcePickerProps) {
  return (
    <GroupedOptionPicker
      label="income source selector"
      sections={groupTransactionOptions(
        sources,
        mostUsedNames,
        "Most Used Categories",
        "All Categories",
      )}
      anchor={anchor}
      viewportHeight={viewportHeight}
      selectedName={selectedName}
      renderIcon={(source) => <IncomeSourceIcon source={source} />}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}
