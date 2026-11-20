// Local Subscription options; API adapters can replace categories later.
import type {
  BillingFrequency,
  SubscriptionCategoryOption,
  SubscriptionDraft,
  SubscriptionSheetStep,
} from "@/types/Subscription";
import { toDateOnly } from "@/utils/date";

export function createInitialSubscriptionDraft(): SubscriptionDraft {
  const today = toDateOnly(new Date());
  return {
    serviceName: "",
    category: "",
    billingFrequency: "monthly",
    amount: "",
    startDate: today,
    nextBillingDate: today,
    endDate: "",
    paymentMethod: "Bank",
    cardLastDigits: "",
    isAutoRenewal: false,
  };
}

export const BILLING_FREQUENCY_OPTIONS: {
  id: BillingFrequency;
  name: string;
}[] = [
  { id: "monthly", name: "Monthly" },
  { id: "weekly", name: "Weekly" },
  { id: "biweekly", name: "Biweekly" },
  { id: "bimonthly", name: "Bimonthly" },
  { id: "quarterly", name: "Quarterly" },
  { id: "semiannually", name: "Semiannually" },
  { id: "yearly", name: "Yearly" },
  { id: "biennially", name: "Biennially" },
];

export const SUBSCRIPTION_CATEGORY_OPTIONS: SubscriptionCategoryOption[] = [
  { id: "education", name: "Education & Learning", iconKey: "education" },
  { id: "digital", name: "Digital Services", iconKey: "digital" },
  { id: "gaming", name: "Gaming & Virtual Worlds", iconKey: "gaming" },
  {
    id: "entertainment",
    name: "Media & Entertainment",
    iconKey: "entertainment",
  },
  { id: "productivity", name: "Productivity & Tools", iconKey: "productivity" },
  { id: "finance", name: "Finance & Investing", iconKey: "finance" },
  { id: "fitness", name: "Health & Fitness", iconKey: "fitness" },
  { id: "others", name: "Others", iconKey: "others" },
];

// Preview shortcut only—not a calculated usage ranking.
export const MOST_USED_SUBSCRIPTION_CATEGORY_NAMES = ["Education & Learning"];

export const SUBSCRIPTION_PREVIOUS_STEP: Record<
  SubscriptionSheetStep,
  SubscriptionSheetStep
> = {
  details: "details",
  "alert-selection": "details",
  "alert-config": "alert-selection",
};
