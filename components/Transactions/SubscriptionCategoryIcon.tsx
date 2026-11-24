import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Reuses category artwork; only standalone symbols get code-built circle backgrounds.
import EducationIcon from "@/assets/icons/home/subscription-coursera.svg";
import DigitalIcon from "@/assets/icons/transactions/subscription-category-digital.svg";
import GamingIcon from "@/assets/icons/transactions/subscription-category-gaming.svg";
import ProductivityIcon from "@/assets/icons/transactions/subscription-category-productivity.svg";
import FinanceIcon from "@/assets/icons/transactions/subscription-category-finance.svg";
import FitnessIcon from "@/assets/icons/transactions/product-category-fitness.svg";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import type { SubscriptionCategoryOption } from "@/types/Subscription";
import { Image } from "expo-image";
import { Text, View } from "react-native";

const SYMBOLS = {
  digital: DigitalIcon,
  gaming: GamingIcon,
  productivity: ProductivityIcon,
  finance: FinanceIcon,
  fitness: FitnessIcon,
};

const SURFACES = {
  education: {
    className: "bg-subscriptionEducation",
    shadow: "inset 0px 2px 8px rgba(10,93,170,0.25)",
  },
  digital: {
    className: "bg-productElectronics",
    shadow: "inset 0px 2px 8px rgba(95,42,255,0.25)",
  },
  gaming: {
    className: "bg-productAppliances",
    shadow: "inset 0px 2px 8px rgba(192,132,0,0.25)",
  },
  productivity: {
    className: "bg-productComputers",
    shadow: "inset 0px 4px 4px rgba(0,51,255,0.25)",
  },
  finance: {
    className: "bg-productTools",
    shadow: "inset 0px 4px 4px rgba(184,0,67,0.25)",
  },
  fitness: {
    className: "bg-productFitness",
    shadow: "inset 0px 2px 4px rgba(98,255,0,0.25)",
  },
};

export default function SubscriptionCategoryIcon({
  category,
}: {
  category: SubscriptionCategoryOption;
}) {
  const initialBackground = useCustomInitialBackground(
    "Subscription",
    category,
    !category.imageUrl && !category.iconKey,
  );
  const key = category.iconKey;
  // These existing assets already include their circles; never double their backgrounds.
  if (!category.imageUrl && (key === "entertainment" || key === "others")) {
    return (
      <View className="h-6 w-6 items-center justify-center overflow-hidden rounded-full">
        <View
          style={{ width: 32, height: 32, transform: [{ scale: 24 / 32 }] }}
        >
          <ExpenseCategoryIcon
            category={{ id: category.id, name: category.name, iconKey: key }}
          />
        </View>
      </View>
    );
  }
  const surface =
    key && key in SURFACES ? SURFACES[key as keyof typeof SURFACES] : undefined;
  const Icon =
    key && key in SYMBOLS ? SYMBOLS[key as keyof typeof SYMBOLS] : undefined;
  return (
    <View
      className={`h-6 w-6 items-center justify-center overflow-hidden rounded-full ${category.imageUrl ? "bg-inputField" : (surface?.className ?? "bg-inputField")}`}
      style={{
        boxShadow: category.imageUrl ? undefined : surface?.shadow,
        backgroundColor:
          !category.imageUrl && !Icon && key !== "education"
            ? initialBackground
            : undefined,
      }}
    >
      {category.imageUrl ? (
        <Image
          source={{ uri: category.imageUrl }}
          contentFit="contain"
          style={{ width: 24, height: 24 }}
        />
      ) : key === "education" ? (
        <EducationIcon />
      ) : Icon ? (
        <View
          style={{ width: 20, height: 20, transform: [{ scale: 16 / 20 }] }}
        >
          <Icon />
        </View>
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-white">
          {category.name.charAt(0)}
        </Text>
      )}
    </View>
  );
}
