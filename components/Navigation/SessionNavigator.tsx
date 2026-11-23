// Owns the existing protected route registrations; provider/startup work stays outside navigation.
import { useAuth } from "@/providers/AuthContexProvider";
import { onboardingComplete } from "@/utils/sessionRoute";
import { Stack } from "expo-router";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// Protected groups remove obsolete auth/private entries when session eligibility changes.
export default function SessionNavigator() {
  const { user, isLoading, isAuthenticated, onboardingHandoff } = useAuth();
  const reduceMotion = useReducedMotion();
  const complete = onboardingComplete(user);
  if (isLoading)
    return (
      <View
        className="flex-1 justify-center gap-4 bg-white px-6"
        accessibilityLabel="Restoring session"
      >
        <View className="h-5 w-2/3 rounded bg-inputField" />
        <View className="h-16 rounded bg-inputField" />
      </View>
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? "none" : "slide_from_right",
        contentStyle: { backgroundColor: "white" },
      }}
    >
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="welcome" options={{ animation: "none" }} />

        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="verify-email" />
      </Stack.Protected>
      {/* Recovery also starts from signed-in Security; OTP/token validation stays in the flow. */}
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="otp" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="index" />
      <Stack.Screen name="privacy-policy" />
      <Stack.Screen name="terms-conditions" />
      <Stack.Protected guard={isAuthenticated && !complete}>
        <Stack.Screen
          name="onboarding/index"
          options={{ gestureEnabled: false }}
        />
      </Stack.Protected>
      <Stack.Protected guard={isAuthenticated && complete && onboardingHandoff}>
        <Stack.Screen
          name="get-started"
          options={{ gestureEnabled: false, animationTypeForReplace: "push" }}
        />
      </Stack.Protected>
      <Stack.Protected guard={isAuthenticated && complete}>
        <Stack.Screen name="reports" />
        <Stack.Screen
          name="(tabs)"
          options={{
            animation: reduceMotion ? "none" : "slide_from_right",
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
            animation: reduceMotion ? "none" : "slide_from_bottom",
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
            animation: reduceMotion ? "none" : "slide_from_bottom",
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
            animation: reduceMotion ? "none" : "slide_from_bottom",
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
            animation: reduceMotion ? "none" : "slide_from_bottom",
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
            animation: reduceMotion ? "none" : "slide_from_bottom",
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
        <Stack.Screen name="settings" />
        <Stack.Screen name="my-profile" />
        <Stack.Screen name="security" />
        <Stack.Screen name="assistant" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="create-category" />
        <Stack.Screen name="budget" />
        <Stack.Screen name="budget-setup" />
        <Stack.Screen name="notes" />
        <Stack.Screen name="note-details" />
        <Stack.Screen name="note-edit" />
      </Stack.Protected>
    </Stack>
  );
}
