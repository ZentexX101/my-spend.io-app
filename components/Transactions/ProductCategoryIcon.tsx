import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Product dropdown artwork: reuse existing symbols and build backgrounds in code.
import ElectronicsIcon from "@/assets/icons/transactions/product-category-electronics.svg";
import FurnitureIcon from "@/assets/icons/transactions/product-category-furniture.svg";
import ComputersIcon from "@/assets/icons/transactions/product-category-computers.svg";
import AutomotiveIcon from "@/assets/icons/transactions/product-category-automotive.svg";
import ToolsIcon from "@/assets/icons/transactions/product-category-tools.svg";
import FitnessIcon from "@/assets/icons/transactions/product-category-fitness.svg";
import ApplianceIcon from "@/assets/icons/home/upcoming-product.svg";
import OthersIcon from "@/assets/icons/transactions/expense-category-others-list.svg";
import type {
  ProductCategoryIconKey,
  ProductCategoryOption,
} from "@/types/Product";
import { Image } from "expo-image";
import { Text, View } from "react-native";

const ICONS = {
  electronics: ElectronicsIcon,
  furniture: FurnitureIcon,
  computers: ComputersIcon,
  automotive: AutomotiveIcon,
  tools: ToolsIcon,
  fitness: FitnessIcon,
};

const BACKGROUNDS: Partial<
  Record<ProductCategoryIconKey, { className: string; shadow: string }>
> = {
  electronics: {
    className: "bg-productElectronics",
    shadow: "inset 0px 2px 8px rgba(95,42,255,0.25)",
  },
  "home-appliances": {
    className: "bg-productAppliances",
    shadow: "inset 0px 2px 8px rgba(192,132,0,0.25)",
  },
  furniture: {
    className: "bg-productFurniture",
    shadow: "inset 0px 2px 10px rgba(255,0,200,0.25)",
  },
  computers: {
    className: "bg-productComputers",
    shadow: "inset 0px 4px 4px rgba(0,51,255,0.25)",
  },
  automotive: {
    className: "bg-productAutomotive",
    shadow: "inset 0px 4px 4px rgba(226,60,0,0.25)",
  },
  tools: {
    className: "bg-productTools",
    shadow: "inset 0px 4px 4px rgba(184,0,67,0.25)",
  },
  fitness: {
    className: "bg-productFitness",
    shadow: "inset 0px 2px 4px rgba(98,255,0,0.25)",
  },
};

export default function ProductCategoryIcon({
  category,
}: {
  category: ProductCategoryOption;
}) {
  const initialBackground = useCustomInitialBackground(
    "Product",
    category,
    !category.imageUrl && !category.iconKey,
  );
  const key = category.iconKey;
  const background = key ? BACKGROUNDS[key] : undefined;

  // Existing Others already includes its circle—do not add another background.
  if (key === "others" && !category.imageUrl) {
    return (
      <View className="h-6 w-6 items-center justify-center overflow-hidden rounded-full">
        <View
          style={{
            width: 32,
            height: 32,
            transform: [{ scale: 24 / 32 }],
          }}
        >
          <OthersIcon />
        </View>
      </View>
    );
  }

  const Icon =
    key && key !== "others" && key !== "home-appliances"
      ? ICONS[key]
      : undefined;

  return (
    <View
      className={`h-6 w-6 items-center justify-center overflow-hidden rounded-full ${background?.className ?? "bg-inputField"}`}
      style={{
        boxShadow: background?.shadow,
        backgroundColor:
          !category.imageUrl && !Icon && key !== "home-appliances"
            ? initialBackground
            : undefined,
      }}
    >
      {category.imageUrl ? (
        <Image
          source={{ uri: category.imageUrl }}
          contentFit="contain"
          style={{ width: 16, height: 16 }}
        />
      ) : key === "home-appliances" ? (
        <View
          style={{
            width: 24,
            height: 24,
            transform: [{ scale: 16 / 24 }],
          }}
        >
          <ApplianceIcon />
        </View>
      ) : Icon ? (
        <View
          style={{
            width: 20,
            height: 20,
            transform: [{ scale: 16 / 20 }],
          }}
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
