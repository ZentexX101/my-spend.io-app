// UI-only eligibility fixture. Replace with subscription state during API integration.
// False previews Figma's Get Pro state; true allows Custom Alert selection for testing.
export const PREVIEW_CAN_USE_CUSTOM_ALERTS = true;

export const ALERT_MESSAGE_PICKER_HEIGHT = 252;

// Figma's placeholder message is preview text, not a generated/sent notification.
export const DEFAULT_CARD_ALERT_MESSAGE =
  "Hey there, Your card Payment Due for X Product is about....";

// Office Expense templates; do not reuse the warranty examples from Product frames.
export const EXPENSE_ALERT_MESSAGE_TEMPLATES = [
  { id: "card-payment", name: DEFAULT_CARD_ALERT_MESSAGE },
  { id: "upcoming-payment", name: "Reminder: upcoming expense payment." },
  { id: "payment-today", name: "Heads up: scheduled payment today." },
];
export const DEFAULT_WARRANTY_ALERT_MESSAGE =
  "Hey there, Your warranty is about to expire...";

export const PRODUCT_ALERT_MESSAGE_TEMPLATES = [
  { id: "warranty-ending", name: DEFAULT_WARRANTY_ALERT_MESSAGE },
  {
    id: "warranty-reminder",
    name: "Reminder: Product warranty ending soon.",
  },
  {
    id: "warranty-check",
    name: "Heads up: Check your product warranty.",
  },
];

// Office Subscription examples, separate from expense-payment/warranty messages.
export const DEFAULT_SUBSCRIPTION_ALERT_MESSAGE =
  "Hey there, Your subscription renewal is coming up...";
export const SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES = [
  { id: "subscription-renewal", name: DEFAULT_SUBSCRIPTION_ALERT_MESSAGE },
  {
    id: "subscription-payment",
    name: "Reminder: upcoming subscription payment.",
  },
  {
    id: "subscription-payment-today",
    name: "Heads up: scheduled payment today.",
  },
];

// Office Loan templates; replace the copied Product/card placeholder in Figma.
export const DEFAULT_LOAN_ALERT_MESSAGE =
  "Hey there, Your loan payment is due soon...";
export const LOAN_ALERT_MESSAGE_TEMPLATES = [
  { id: "loan-payment", name: DEFAULT_LOAN_ALERT_MESSAGE },
  { id: "loan-installment", name: "Reminder: upcoming loan installment." },
  { id: "loan-payment-today", name: "Heads up: scheduled payment today." },
];
