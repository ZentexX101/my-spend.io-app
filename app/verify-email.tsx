import { getUserProfile } from "@/api/apis/userService";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useAuth } from "@/providers/AuthContexProvider";
import { User } from "@/types/User";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";

const VerifyEmailScreen = () => {
  const router = useRouter();
  const { token, user, plan_name, billing_cycle, email } =
    useLocalSearchParams<{
      token: string;
      user: string;
      plan_name: string;
      billing_cycle: string;
      email: string;
    }>();
  const { setSession } = useAuth();
  const [isVerified, setIsVerified] = useState(false);
  const [polling, setPolling] = useState(true);
  const { showError } = useAlertDialog();
  useEffect(() => {
    if (!token) {
      showError("Missing verification token.", "Verification Error", () =>
        router.replace("/sign-in"),
      );
      return;
    }

    let interval: ReturnType<typeof setInterval>;

    const checkVerification = async () => {
      try {
        const userProfile = await getUserProfile(token);

        if (userProfile?.isVerified) {
          clearInterval(interval);
          setPolling(false);
          await handleSuccess(userProfile);
        }
      } catch (err) {
        console.log(getErrorMessage(err));
      }
    };

    checkVerification();

    interval = setInterval(checkVerification, 3000);

    return () => clearInterval(interval);
  }, [token]);

  //   success function after email verification
  const handleSuccess = async (verifiedUser: User) => {
    await setSession(verifiedUser, token);

    const validPlans = ["tierOne", "tierTwo", "tierThree"];

    if (plan_name && validPlans.includes(plan_name)) {
      // Navigate to checkout (placeholder)
      // router.replace(`/instant-checkout?plan_name=${plan_name}&billing_cycle=${billing_cycle || "monthly"}`);
      router.replace({
        pathname: "/instant-checkout",
        params: {
          plan_name,
          billing_cycle: billing_cycle || "monthly",
        },
      });
      return;
    }

    router.replace({
      pathname: "/onboarding",
      params: {
        plan_name,
        billing_cycle: billing_cycle || "monthly",
      },
    });
  };

  return (
    <View>
      <Text>VerifyEmailScreen</Text>
    </View>
  );
};

export default VerifyEmailScreen;
