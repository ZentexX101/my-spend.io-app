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
