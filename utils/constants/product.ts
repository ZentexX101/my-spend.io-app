// Product fixtures stay outside UI so an API adapter can replace them later.
import type { ProductCategoryOption, ProductDraft } from "@/types/Product";
import { toDateOnly } from "@/utils/date";

export function createInitialProductDraft(): ProductDraft {
  const today = toDateOnly(new Date());

  return {
    name: "",
    price: "",
    category: "",
    shopDetails: "",
    paymentMethod: "Bank",
    cardLastDigits: "",
    warrantyStartDate: today,
    warrantyEndDate: today,
    addToExpense: false,
  };
}

export const PRODUCT_CATEGORY_OPTIONS: ProductCategoryOption[] = [
  { id: "electronics", name: "Electronics", iconKey: "electronics" },
  {
    id: "home-appliances",
    name: "Home Appliances",
    iconKey: "home-appliances",
  },
  {
    id: "furniture",
    name: "Furniture & Mattresses",
    iconKey: "furniture",
  },
  {
    id: "computers",
    name: "Computers & Accessories",
    iconKey: "computers",
  },
  {
    id: "automotive",
    name: "Automotive Products",
    iconKey: "automotive",
  },
  {
    id: "tools",
    name: "Tools & Power Equipment",
    iconKey: "tools",
  },
  { id: "fitness", name: "Fitness Equipment", iconKey: "fitness" },
  { id: "others", name: "Others", iconKey: "others" },
];

export const MOST_USED_PRODUCT_CATEGORY_NAMES = ["Electronics"];
