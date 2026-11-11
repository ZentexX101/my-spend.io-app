import "@/global.css";
import { AlertDialogProvider } from "@/providers/AlertDialogProvider";
import { AuthContextProvider } from "@/providers/AuthContexProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { ExpensePreviewProvider } from "@/providers/ExpensePreviewProvider";
import { IncomePreviewProvider } from "@/providers/IncomePreviewProvider";
import { useFonts } from "expo-font";
import { SplashScreen, Stack } from "expo-router";
import { useEffect } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { ProductPreviewProvider } from "@/providers/ProductPreviewProvider";
import { SubscriptionPreviewProvider } from "@/providers/SubscriptionPreviewProvider";
import { LoanPreviewProvider } from "@/providers/LoanPreviewProvider";
import { KeyboardProvider } from "react-native-keyboard-controller";
SplashScreen.preventAutoHideAsync();
export default function RootLayout() {
  const reduceMotion = useReducedMotion();

  // importing fonts
  const [fontsLoaded] = useFonts({
    "PlusJakartaSans-Regular": require("@/assets/fonts/PlusJakartaSans-Regular.ttf"),
    "PlusJakartaSans-SemiBold": require("@/assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    "PlusJakartaSans-medium-500": require("@/assets/fonts/PlusJakartaSans-Medium.ttf"),
    "PlusJakartaSans-Bold-700": require("@/assets/fonts/PlusJakartaSans-Bold.ttf"),
  });
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;
  return (
    <KeyboardProvider preload={false}>
      <QueryProvider>
        <AuthContextProvider>
          <AlertDialogProvider>
            <IncomePreviewProvider>
              <ExpensePreviewProvider>
                <ProductPreviewProvider>
                  <SubscriptionPreviewProvider>
                    <LoanPreviewProvider>
                      <Stack screenOptions={{ headerShown: false }}>
                        <Stack.Screen name="welcome" />
                        <Stack.Screen name="index" />
                        <Stack.Screen name="sign-in" />
                        <Stack.Screen name="sign-up" />
                        <Stack.Screen name="forgot-password" />
                        <Stack.Screen name="otp" />
                        <Stack.Screen name="verify-email" />
                        <Stack.Screen name="reset-password" />
                        <Stack.Screen name="onboarding/index" />
                        <Stack.Screen
                          name="(tabs)"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            animationTypeForReplace: "push",
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="income"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="income-details"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                          }}
                        />
                        <Stack.Screen
                          name="edit-income"
                          options={{
                            animationDuration: 180,
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            contentStyle: { backgroundColor: "transparent" },
                          }}
                        />
                        <Stack.Screen
                          name="expense"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="expense-details"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                          }}
                        />
                        <Stack.Screen
                          name="edit-expense"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: { backgroundColor: "transparent" },
                          }}
                        />
                        <Stack.Screen
                          name="product"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="product-details"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="edit-product"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: { backgroundColor: "transparent" },
                          }}
                        />
                        <Stack.Screen
                          name="loan"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="notification"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="edit-notification"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 180,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="loan-details"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="edit-loan"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: { backgroundColor: "transparent" },
                          }}
                        />
                        <Stack.Screen
                          name="subscription"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="subscription-details"
                          options={{
                            animation: reduceMotion ? "none" : "fade",
                            animationDuration: 250,
                            contentStyle: { backgroundColor: "white" },
                          }}
                        />
                        <Stack.Screen
                          name="edit-subscription"
                          options={{
                            presentation: "transparentModal",
                            animation: reduceMotion
                              ? "none"
                              : "slide_from_bottom",
                            animationDuration: 180,
                            contentStyle: { backgroundColor: "transparent" },
                          }}
                        />
                        <Stack.Screen
                          name="add-transaction"
                          options={{
                            presentation: "transparentModal",
                            animation: "slide_from_bottom",
                            contentStyle: { backgroundColor: "transparent" },
                          }}
                        />
                      </Stack>
                    </LoanPreviewProvider>
                  </SubscriptionPreviewProvider>
                </ProductPreviewProvider>
              </ExpensePreviewProvider>
            </IncomePreviewProvider>
          </AlertDialogProvider>
        </AuthContextProvider>
      </QueryProvider>
    </KeyboardProvider>
  );
}
