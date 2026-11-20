// Shared types used by Home dashboard UI components.
import type { ComponentType } from "react";
import type { SvgProps } from "react-native-svg";

export interface HomeFeature {
  id:
    | "expense"
    | "income"
    | "product"
    | "subscription"
    | "loan"
    | "report"
    | "alert"
    | "add"
    | "budget"
    | "notes";
  label: string;
  icon: ComponentType<SvgProps>;
  iconColor?: string;
}

export interface HomeCountdownItem {
  label: string;
  value: string;
}

export interface HomeUpcomingAlert {
  category: string;
  title: string;
  shopName: string;
  countdown: HomeCountdownItem[];
}

export interface HomeSubscription {
  category?: import("@/types/Subscription").SubscriptionCategoryOption;
  id: string;
  name: string;
  nextPaymentDate: string;
  icon?: ComponentType<SvgProps>;
  iconBackground: string;
}

export interface HomePromo {
  id: string;
  title?: string;
  imageUrl?: string;
}
