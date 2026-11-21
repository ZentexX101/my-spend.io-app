// Keeps provider order and NotificationSync lifetime identical to the root layout.
import NotificationSync from "@/components/Notification/NotificationSync";
import { ShoppingNotesProvider } from "@/providers/ShoppingNotesProvider";
import { BudgetProvider } from "@/providers/BudgetProvider";
import { CatalogProvider } from "@/providers/CatalogProvider";
import { AlertDialogProvider } from "@/providers/AlertDialogProvider";
import { AuthContextProvider } from "@/providers/AuthContexProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { ExpensePreviewProvider } from "@/providers/ExpensePreviewProvider";
import { IncomePreviewProvider } from "@/providers/IncomePreviewProvider";
import { ProductPreviewProvider } from "@/providers/ProductPreviewProvider";
import { SubscriptionPreviewProvider } from "@/providers/SubscriptionPreviewProvider";
import { LoanPreviewProvider } from "@/providers/LoanPreviewProvider";
import { KeyboardProvider } from "react-native-keyboard-controller";
import type { ReactNode } from "react";
import AppUpdatePrompt from "@/components/Updates/AppUpdatePrompt";

export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <KeyboardProvider preload={false}>
      <QueryProvider>
        <AuthContextProvider>
          <NotificationSync />
          <AlertDialogProvider>
            <CatalogProvider>
              <IncomePreviewProvider>
                <ExpensePreviewProvider>
                  <ProductPreviewProvider>
                    <SubscriptionPreviewProvider>
                      <LoanPreviewProvider>
                        <BudgetProvider>
                          <ShoppingNotesProvider>
                            {children}
                          </ShoppingNotesProvider>
                        </BudgetProvider>
                      </LoanPreviewProvider>
                    </SubscriptionPreviewProvider>
                  </ProductPreviewProvider>
                </ExpensePreviewProvider>
              </IncomePreviewProvider>
            </CatalogProvider>
            <AppUpdatePrompt />
          </AlertDialogProvider>
        </AuthContextProvider>
      </QueryProvider>
    </KeyboardProvider>
  );
}
