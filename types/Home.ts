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
    | "add";
  label: string;
  icon: ComponentType<SvgProps>;
}
