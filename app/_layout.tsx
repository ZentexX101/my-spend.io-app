import NotificationSync from "@/components/Notification/NotificationSync";
import { ShoppingNotesProvider } from "@/providers/ShoppingNotesProvider";
import { BudgetProvider } from "@/providers/BudgetProvider";
import { CatalogProvider } from "@/providers/CatalogProvider";
import "@/global.css";
import { AlertDialogProvider } from "@/providers/AlertDialogProvider";
import { AuthContextProvider } from "@/providers/AuthContexProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { ExpensePreviewProvider } from "@/providers/ExpensePreviewProvider";
import { IncomePreviewProvider } from "@/providers/IncomePreviewProvider";
import { useFonts } from "expo-font";
import { SplashScreen, Stack, usePathname } from "expo-router";
import { useEffect } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { ProductPreviewProvider } from "@/providers/ProductPreviewProvider";
import { SubscriptionPreviewProvider } from "@/providers/SubscriptionPreviewProvider";
import { LoanPreviewProvider } from "@/providers/LoanPreviewProvider";
import { KeyboardProvider } from "react-native-keyboard-controller";
void SplashScreen.preventAutoHideAsync().catch(() => {});
export default function RootLayout() {
  const reduceMotion = useReducedMotion();
  const pathname = usePathname();

  // importing fonts
  const [fontsLoaded, fontError] = useFonts({
    "PlusJakartaSans-Regular": require("@/assets/fonts/PlusJakartaSans-Regular.ttf"),
    "PlusJakartaSans-SemiBold": require("@/assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    "PlusJakartaSans-medium-500": require("@/assets/fonts/PlusJakartaSans-Medium.ttf"),
    "PlusJakartaSans-Bold-700": require("@/assets/fonts/PlusJakartaSans-Bold.ttf"),
  });
  const ready = fontsLoaded || Boolean(fontError);
  useEffect(() => {
    // Index waits for the saved welcome flag; Welcome owns its first-run cover.
    if (!ready || pathname === "/" || pathname === "/welcome") return;
    let second: number | null = null;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        void SplashScreen.hideAsync().catch(() => {});
      });
    });
    return () => {
      cancelAnimationFrame(first);
      if (second !== null) cancelAnimationFrame(second);
    };
  }, [ready, pathname]);
  if (!ready) return null;
  return (
    <KeyboardProvider preload={false}>
      <QueryProvider>
        <AuthContextProvider>
          <NotificationSync/>
          <AlertDialogProvider>
            <CatalogProvider>
            <IncomePreviewProvider>
              <ExpensePreviewProvider>
                <ProductPreviewProvider>
                  <SubscriptionPreviewProvider>
                    <LoanPreviewProvider>
                      <BudgetProvider><ShoppingNotesProvider>
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          animation: reduceMotion ? "none" : "slide_from_right",
                          contentStyle: { backgroundColor: "white" },
                        }}
                      >
                        <Stack.Screen name="welcome" />
                        <Stack.Screen name="index" />
                        <Stack.Screen name="sign-in" />
                        <Stack.Screen name="sign-up" />
                        <Stack.Screen name="forgot-password" />
                        <Stack.Screen name="otp" />
                        <Stack.Screen name="verify-email" />
                        <Stack.Screen name="reset-password" />
                        <Stack.Screen name="onboarding/index" />
                        <Stack.Screen name="reports" />
                        <Stack.Screen
                          name="(tabs)"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            animationTypeForReplace: "push",
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen name="income" />
                        <Stack.Screen name="income-details" />
                        <Stack.Screen
                          name="edit-income"
                          options={{
                            animationDuration: 180,
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            contentStyle: {
                              backgroundColor: "transparent",
                            },
                          }}
                        />
                        <Stack.Screen name="expense" />
                        <Stack.Screen name="expense-details" />
                        <Stack.Screen
                          name="edit-expense"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: {
                              backgroundColor: "transparent",
                            },
                          }}
                        />
                        <Stack.Screen name="product" />
                        <Stack.Screen name="product-details" />
                        <Stack.Screen
                          name="edit-product"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: {
                              backgroundColor: "transparent",
                            },
                          }}
                        />
                        <Stack.Screen name="loan" />
                        <Stack.Screen name="notification" />
                        <Stack.Screen name="edit-notification" />
                        <Stack.Screen name="loan-details" />
                        <Stack.Screen
                          name="edit-loan"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: {
                              backgroundColor: "transparent",
                            },
                          }}
                        />
                        <Stack.Screen name="subscription" />
                        <Stack.Screen name="subscription-details" />
                        <Stack.Screen
                          name="edit-subscription"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: {
                              backgroundColor: "transparent",
                            },
                          }}
                        />
                        <Stack.Screen
                          name="add-transaction"
                          options={{
                            presentation: "transparentModal",
                            animation: "slide_from_bottom",
                            contentStyle: {
                              backgroundColor: "transparent",
                            },
                          }}
                        />
                      </Stack>
                    </ShoppingNotesProvider></BudgetProvider>
                    </LoanPreviewProvider>
                  </SubscriptionPreviewProvider>
                </ProductPreviewProvider>
              </ExpensePreviewProvider>
            </IncomePreviewProvider>
            </CatalogProvider>
          </AlertDialogProvider>
        </AuthContextProvider>
      </QueryProvider>
    </KeyboardProvider>
  );
}
