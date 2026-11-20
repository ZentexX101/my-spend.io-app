// Defines Subscription form data separately from future backend payloads.
import type { AlertDeliveryKind, CustomAlertDraft } from "@/types/Alert";
export type BillingFrequency =
  | "weekly"
  | "monthly"
  | "biweekly"
  | "bimonthly"
  | "quarterly"
  | "semiannually"
  | "yearly"
  | "biennially"
  | (string & {});
export type SubscriptionSheetStep =
  | "details"
  | "alert-selection"
  | "alert-config";

export interface SubscriptionDraft {
  serviceName: string;
  category: string;
  billingFrequency: BillingFrequency;
  amount: string;
  startDate: string;
  nextBillingDate: string;
  endDate: string;
  paymentMethod: string;
  cardLastDigits: string;
  isAutoRenewal: boolean;
}

export type SubscriptionDraftChange = <K extends keyof SubscriptionDraft>(
  field: K,
  value: SubscriptionDraft[K],
) => void;

export type SubscriptionFormErrors = Partial<
  Record<
    Exclude<keyof SubscriptionDraft, "isAutoRenewal" | "paymentMethod">,
    string
  >
>;

export type SubscriptionCategoryIconKey =
  | "education"
  | "digital"
  | "gaming"
  | "entertainment"
  | "productivity"
  | "finance"
  | "fitness"
  | "others";

export interface SubscriptionCategoryOption {
  id: string;
  name: string;
  iconKey?: SubscriptionCategoryIconKey;
  imageUrl?: string;
  color?: string;
}

export interface SubscriptionAlertSetup {
  kind: AlertDeliveryKind | null;
  custom?: CustomAlertDraft;
}
export interface SubscriptionSubmission {
  draft: SubscriptionDraft;
  alert: SubscriptionAlertSetup;
}
export interface SubscriptionEntry extends Omit<
  SubscriptionDraft,
  "amount" | "category"
> {
  id: string;
  createdAt: number;
  amount: number;
  category: SubscriptionCategoryOption;
  alert: SubscriptionAlertSetup;
}
