// Verbatim office mobile policy text; dates and section numbering intentionally retained.
export interface LegalBlock {
  kind: "title" | "updated" | "heading" | "subheading" | "paragraph";
  text: string;
}
export const PRIVACY_POLICY: LegalBlock[] = [
  {
    kind: "title",
    text: "Privacy Policy – MySpend",
  },
  {
    kind: "updated",
    text: "Last Updated: 24/12/2025",
  },
  {
    kind: "paragraph",
    text: "MySpend (“we”, “our”, “us”) values your privacy. This Privacy Policy explains how we collect, use, store, process, and protect your personal data when you use the MySpend mobile application, dashboard, website, and related services (“Service”).",
  },
  {
    kind: "heading",
    text: "1. Information We Collect",
  },
  {
    kind: "subheading",
    text: "1.1 Account & Identity Information:",
  },
  {
    kind: "paragraph",
    text: "User ID, Name, Email, Encrypted password, Google OAuth identifier, Profile picture, Country, Phone number, Occupation, Preferred currency/timezone.",
  },
  {
    kind: "subheading",
    text: "1.2 Financial Data (User-Provided):",
  },
  {
    kind: "paragraph",
    text: "Income/expense records, Loan details, Subscriptions, Recurring payments, Notes, and tags.",
  },
  {
    kind: "subheading",
    text: "1.3 Subscription & Transaction Data:",
  },
  {
    kind: "paragraph",
    text: "Plan details, Transaction amount, Payment method type (Stripe, Crypto). (⚠️ We do not store credit card/bank credentials).",
  },
  {
    kind: "subheading",
    text: "1.4 Alerts & Notifications:",
  },
  {
    kind: "paragraph",
    text: "Reminder titles, Delivery channels (email, SMS, call), Status.",
  },
  {
    kind: "subheading",
    text: "1.5 Technical & Usage Data:",
  },
  {
    kind: "paragraph",
    text: "Device info, IP address, App usage logs.",
  },
  {
    kind: "heading",
    text: "2. Purpose of Data Processing",
  },
  {
    kind: "paragraph",
    text: "Account management, tracking features, payment processing, sending alerts, and service improvements.",
  },
  {
    kind: "heading",
    text: "3. Profiling & Automated Processing",
  },
  {
    kind: "paragraph",
    text: "Insights and summaries are generated, but no automated decision-making with legal effects is performed.",
  },
  {
    kind: "heading",
    text: "4. Cookies & Similar Technologies",
  },
  {
    kind: "paragraph",
    text: "Used for sessions, preferences, and analytics.",
  },
  {
    kind: "heading",
    text: "5. Data Sharing",
  },
  {
    kind: "paragraph",
    text: "Personal data is never sold. Shared only with trusted service providers (payments, analytics) under protection agreements.",
  },
  {
    kind: "heading",
    text: "6. Data Security",
  },
  {
    kind: "paragraph",
    text: "SSL/TLS encryption, secure databases, and monitoring.",
  },
  {
    kind: "heading",
    text: "7. Account Deletion & Retention",
  },
  {
    kind: "paragraph",
    text: "7.1 Temporary Deactivation: 30-day recovery period after deletion request.\n7.2 Permanent Deletion: Data is removed from active systems after 30 days.\n7.3 Exceptions: Data may be retained for legal, audit, or fraud prevention purposes.",
  },
  {
    kind: "heading",
    text: "8. User Rights",
  },
  {
    kind: "paragraph",
    text: "Right to access, correct, export, or request deletion of personal data.",
  },
  {
    kind: "heading",
    text: "9. Children’s Privacy",
  },
  {
    kind: "paragraph",
    text: "Not intended for users under 13.",
  },
  {
    kind: "heading",
    text: "11. Contact Information",
  },
  {
    kind: "paragraph",
    text: "Email: hello@myspend.io",
  },
];
export const TERMS_AND_CONDITIONS: LegalBlock[] = [
  {
    kind: "title",
    text: "Terms & Conditions – MySpend",
  },
  {
    kind: "updated",
    text: "Last Updated: 24/12/2025",
  },
  {
    kind: "heading",
    text: "1. Eligibility",
  },
  {
    kind: "paragraph",
    text: "Must be at least 13 years old.",
  },
  {
    kind: "heading",
    text: "2. Account Registration",
  },
  {
    kind: "paragraph",
    text: "User is responsible for account security and accuracy of information.",
  },
  {
    kind: "heading",
    text: "3. Use of the Service",
  },
  {
    kind: "paragraph",
    text: "Tools for tracking finances and reminders. MySpend does not provide financial or legal advice.",
  },
  {
    kind: "heading",
    text: "4. Subscription Plans & Access",
  },
  {
    kind: "paragraph",
    text: "Subscription features depend on the plan.\n• Auto-Renewal: Occurs at the end of the billing period. Crypto renewals require manual payment.\n• Cancellation: Stops future renewals; access remains until the end of the period.",
  },
  {
    kind: "heading",
    text: "5. Payments",
  },
  {
    kind: "paragraph",
    text: "Processed by third parties. MySpend does not store card or bank credentials.",
  },
  {
    kind: "heading",
    text: "6. Alerts & Notifications",
  },
  {
    kind: "paragraph",
    text: "Delivery depends on subscription limits and system availability. No guarantee of specific timing.",
  },
  {
    kind: "heading",
    text: "7. User Responsibilities",
  },
  {
    kind: "paragraph",
    text: "No unlawful use, interference, or reverse engineering of the platform.",
  },
  {
    kind: "heading",
    text: "8. Account Deletion & Termination",
  },
  {
    kind: "paragraph",
    text: "30-day recovery period for user-initiated deletion. MySpend may terminate accounts for violations or fraudulent behavior.",
  },
  {
    kind: "heading",
    text: "9. Limitation of Liability",
  },
  {
    kind: "paragraph",
    text: 'Service is "as is". MySpend is not liable for indirect damages or financial decisions made using the tool.',
  },
];
