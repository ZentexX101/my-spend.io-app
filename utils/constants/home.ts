import BudgetIcon from "@/assets/icons/onboarding/hugeicons_wallet-01.svg";
import NotesIcon from "@/assets/icons/onboarding/hugeicons_note.svg";
// Preview data and feature configuration for the Home dashboard.
import AddIcon from "@/assets/icons/home/add.svg";
import AlertIcon from "@/assets/icons/home/alert.svg";
import ExpenseIcon from "@/assets/icons/home/expense.svg";
import IncomeIcon from "@/assets/icons/home/income.svg";
import LoanIcon from "@/assets/icons/home/loan.svg";
import ProductIcon from "@/assets/icons/home/product.svg";
import ReportIcon from "@/assets/icons/home/report.svg";
import SubscriptionIcon from "@/assets/icons/home/subscription.svg";
import CourseraIcon from "@/assets/icons/home/subscription-coursera.svg";
import FigmaIcon from "@/assets/icons/home/subscription-figma.svg";
import type { HomeFeature, HomePromo } from "@/types/Home";

export const HOME_FEATURES: HomeFeature[] = [
  { id: "expense", label: "Expense", icon: ExpenseIcon },
  { id: "income", label: "Income", icon: IncomeIcon },
  { id: "product", label: "Product", icon: ProductIcon },
  { id: "subscription", label: "Subscription", icon: SubscriptionIcon },
  { id: "loan", label: "Loan", icon: LoanIcon },
  { id: "report", label: "Report", icon: ReportIcon },
  { id: "alert", label: "Alert", icon: AlertIcon },
  { id: "budget", label: "Budget", icon: BudgetIcon, iconColor: "#00A46B" },
  { id: "notes", label: "Notes", icon: NotesIcon, iconColor: "#7319A7" },
  { id: "add", label: "Add", icon: AddIcon },
];

export const HOME_PREVIEW = {
  balance: "$4,500",
  income: "+$5,000",
  expense: "-$500",
  dateRange: "Oct 05, 2025 - Nov 05, 2025",

  upcomingAlert: {
    category: "Products",
    title: "Walton Tv",
    shopName: "Drop Five Digital",
    countdown: [
      { value: "02", label: "Day" },
      { value: "05", label: "Hours" },
      { value: "25", label: "Minutes" },
    ],
  },

  subscriptions: [
    {
      id: "figma",
      name: "Figma",
      nextPaymentDate: "09 Mar 2026",
      icon: FigmaIcon,
      iconBackground: "#D5C7FF",
    },
    {
      id: "coursera",
      name: "Coursera",
      nextPaymentDate: "09 Mar 2026",
      icon: CourseraIcon,
      iconBackground: "#C7E5FF",
    },
  ],
  promo: {
    id: "home-promo-preview",
    title: "Take Control of Your Finances, Effortlessly",
  } satisfies HomePromo,
};
