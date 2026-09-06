import { checkUserVerification, getUserProfile } from "@/api/apis/userService";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useAuth } from "@/providers/AuthContexProvider";
import { User } from "@/types/User";
import { getErrorMessage } from "@/utils/errrorHandler";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const VerifyEmailScreen = () => {
  const router = useRouter();
  const { email, plan_name, billing_cycle } = useLocalSearchParams<{
    email: string;
    plan_name: string;
    billing_cycle: string;
  }>();
  const { setSession } = useAuth();
  const [polling, setPolling] = useState(true);
  const { showError } = useAlertDialog();
  useEffect(() => {
    if (!email) {
      showError("Missing verification email.", "Verification Error", () =>
        router.replace("/sign-in"),
      );
      return;
    }

    let isMounted = true;
    let isRequestInProgress = false;
    let isFinished = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    const checkVerification = async () => {
      if (isRequestInProgress || isFinished) return;
      isRequestInProgress = true;
      try {
        const result = await checkUserVerification(email);
        if (!result.isVerified || !isMounted) return;
        isFinished = true;
        if (interval) {
          clearInterval(interval);
        }
        setPolling(false);

        await setSession(result.user, result.token, result.refreshToken);
        const validPlans = ["tierOne", "tierTwo", "tierThree"];
        if (plan_name && validPlans.includes(plan_name)) {
          router.replace({
            pathname: "/instant-checkout",
            params: {
              plan_name,
              billing_cycle: billing_cycle || "monthly",
            },
          });
        } else {
          router.replace({
            pathname: "/onboarding",
            params: {
              plan_name: plan_name || "",
              billing_cycle: billing_cycle || "monthly",
            },
          });
        }
      } catch (error) {
        console.log(
          "Verification check failed:",
          getErrorMessage(error, "Could not check verification status."),
        );
      } finally {
        isRequestInProgress = false;
      }
    };
    checkVerification();
    interval = setInterval(checkVerification, 3000);

    return () => {
      isMounted = false;
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [email, plan_name, billing_cycle, router, setSession, showError]);

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      <View className="flex-1 bg-white items-center justify-center px-5">
        <View
          className="w-full max-w-sm bg-white rounded-xl p-4 pt-10 items-center shadow-black border border-inputFieldBorder"
          style={{
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.05,
            shadowRadius: 12.5,
            elevation: 1,
          }}
        >
          {/* Green circle with mail icon */}
          <View className="w-16 h-16 p-3 bg-primaryGreen rounded-full items-center justify-center mb-4">
            <Ionicons name="mail-outline" size={32} color="#FFFFFF" />
          </View>
          {/* Header */}
          <Text className="text-lg text-primaryBlack text-center mb-4 font-PlusJakartaSans-Bold-700">
            Check your email
          </Text>
          {/* Body text */}
          <Text className="text-primaryGray text-center leading-5 mb-2 font-PlusJakartaSans-Regular text-sm">
            {"We've sent a verification link to your email address."}
          </Text>
          <Text className="text-primaryGray text-center leading-5 mb-6 font-PlusJakartaSans-Regular text-sm">
            Open the email and click{" "}
            <Text className="font-PlusJakartaSans-Bold-700 text-primaryGray text-sm">
              Verify Email
            </Text>{" "}
            to activate your account.
          </Text>
          {/* Tips box */}
          <View className="w-full bg-inputField rounded-md px-4 py-2">
            <Text className="text-primaryGray text-xs font-PlusJakartaSans-SemiBold mb-1">
              {"Didn't receive the email?"}
            </Text>
            <View className="flex-row items-start mb-2 ">
              <Text className="text-primaryGray mr-2 text-xs font-PlusJakartaSans-Regular">
                {" "}
                •
              </Text>
              <Text className="text-primaryGray flex-1 text-xs font-PlusJakartaSans-Regular">
                Check your Spam or Promotions folder
              </Text>
            </View>
            <View className="flex-row items-start mb-2 ">
              <Text className="text-primaryGray mr-2 text-xs font-PlusJakartaSans-Regular">
                {" "}
                •
              </Text>
              <Text className="text-primaryGray flex-1 text-xs font-PlusJakartaSans-Regular">
                Make sure you used the correct email address during sign-up
              </Text>
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default VerifyEmailScreen;
