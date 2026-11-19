import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useAuth } from "@/providers/AuthContexProvider";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface SocialLoginsProps {
  planName?: string;
  billingCycle?: string;
}

const SocialLogins = ({ planName, billingCycle }: SocialLoginsProps) => {
  const { signInWithGoogle } = useAuth();
  const { showError } = useAlertDialog();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const pendingRef = useRef(false);

  const handleGoogleLogin = async () => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setIsLoading(true);
    try {
      const result = await signInWithGoogle();

      if (result.success) {
        const userData = result.data;
        // Payment/trial routing is deferred; ordinary existing/new account flow applies.
        // 3. If user already existed → home
        if (userData?.alreadyExists === true) {
          router.replace("/(tabs)/home");
          return;
        }

        // 4. New user → onboarding

        router.replace({
          pathname: "/onboarding",
          params: { plan_name: planName, billing_cycle: billingCycle },
        });
      } else if (!result.cancelled) {
        showError(result.message || "An error occurred", "Login Failed");
      }
    } catch (error: any) {
      showError(error.message || "Google sign-in failed", "Login Failed");
    } finally {
      pendingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <View className="mb-4">
      {/* Google Login */}
      <TouchableOpacity
        className="flex-row items-center justify-center bg-white border border-[#ECECEC] rounded-lg py-4 px-6"
        onPress={handleGoogleLogin}
        disabled={isLoading}
        activeOpacity={0.7}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#374151" />
        ) : (
          <>
            <Image
              className="h-6 w-6"
              source={require("@/assets/google.png")}
              resizeMode="contain"
            />
            <Text className="ml-3 text-base font-PlusJakartaSans-medium-500 text-gray-700">
              Continue with Google
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
};

export default SocialLogins;
