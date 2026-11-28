import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Reuses category artwork at its original size, clipping export backgrounds to a circle.
import FoodFieldIcon from "@/assets/icons/transactions/expense-category-food-field.svg";
import FoodIcon from "@/assets/icons/transactions/expense-category-food-list.svg";
import TransportationIcon from "@/assets/icons/transactions/expense-category-transportation-list.svg";
import UtilitiesIcon from "@/assets/icons/transactions/expense-category-utilities-list.svg";
import HousingIcon from "@/assets/icons/transactions/expense-category-housing-list.svg";
import HealthIcon from "@/assets/icons/transactions/expense-category-health-list.svg";
import EntertainmentIcon from "@/assets/icons/transactions/expense-category-entertainment-list.svg";
import ShoppingIcon from "@/assets/icons/transactions/expense-category-shopping-list.svg";
import EducationIcon from "@/assets/icons/transactions/expense-category-education-list.svg";
import PersonalCareIcon from "@/assets/icons/transactions/expense-category-personal-care-list.svg";
import DebtIcon from "@/assets/icons/transactions/expense-category-debt-list.svg";
import LoanIcon from "@/assets/icons/transactions/expense-category-loan-list.svg";
import GiftsIcon from "@/assets/icons/transactions/expense-category-gifts-list.svg";
import OthersIcon from "@/assets/icons/transactions/expense-category-others-list.svg";
import type { ExpenseCategoryOption } from "@/types/Expense";
import { Image } from "expo-image";
import { Text, View } from "react-native";

const LOCAL_ICONS = {
  food: FoodIcon,
  transportation: TransportationIcon,
  utilities: UtilitiesIcon,
  housing: HousingIcon,
  health: HealthIcon,
  entertainment: EntertainmentIcon,
  shopping: ShoppingIcon,
  education: EducationIcon,
  "personal-care": PersonalCareIcon,
  debt: DebtIcon,
  loan: LoanIcon,
  gifts: GiftsIcon,
  others: OthersIcon,
};

export default function ExpenseCategoryIcon({
  category,
  size = 35,
}: {
  category: ExpenseCategoryOption;
  size?: 20 | 32 | 35;
}) {
  const initialBackground = useCustomInitialBackground(
    "Expense",
    category,
    !category.imageUrl && !category.iconKey,
  );
  const Icon = category.iconKey ? LOCAL_ICONS[category.iconKey] : undefined;
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor:
          !Icon && !category.imageUrl ? initialBackground : undefined,
      }}
    >
      {category.imageUrl ? (
        <Image
          source={{ uri: category.imageUrl }}
          contentFit="contain"
          style={{ width: size, height: size }}
        />
      ) : category.iconKey === "food" && size === 20 ? (
        <FoodFieldIcon />
      ) : Icon ? (
        <View
          style={{ width: 32, height: 32, transform: [{ scale: size / 32 }] }}
        >
          <Icon />
        </View>
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-white">
          {category.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}
