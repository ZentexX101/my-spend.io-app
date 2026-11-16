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
        const validPlans = ["tierOne", "tierTwo", "tierThree"];

        // 1. Free trial case
        if (!userData?.alreadyExists === true && planName === "trial") {
          // router.replace("/free-trial");
          return;
        }

        // 2. If plan selected (paid plans)
        if (planName && validPlans.includes(planName)) {
          router.replace(
            `/instant-checkout?plan_name=${planName}&billing_cycle=${billingCycle || "monthly"}`,
          );
          return;
        }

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
      } else {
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

// import { useAlertDialog } from "@/hooks/useAlertDialog";
// import { useAuth } from "@/providers/AuthContexProvider";
// import { useRouter } from "expo-router";
// import { useState } from "react";
// import {
//   ActivityIndicator,
//   Image,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";

// interface SocialLoginsProps {
//   planName?: string;
//   billingCycle?: string;
// }

// const SocialLogins = ({ planName, billingCycle }: SocialLoginsProps) => {
//   const { signInWithGoogle } = useAuth();
//   const { showError } = useAlertDialog();
//   const router = useRouter();
//   const [isLoading, setIsLoading] = useState(false);

//   const handleGoogleLogin = async () => {
//     setIsLoading(true);
//     try {
//       const result = await signInWithGoogle();
//       if (result.success) {
//         const userData = result.data;
//         const validPlans = ["tierOne", "tierTwo", "tierThree"];
//         const isNewUser = !userData?.alreadyExists; // নতুন ইউজার কিনা তা চেক

//         // ১. নতুন ইউজার হলে সবসময় অনবোর্ডিং পেজে পাঠাবো
//         if (isNewUser) {
//           router.replace({
//             pathname: "/onboarding",
//             params: {
//               plan_name: planName || "",
//               billing_cycle: billingCycle || "monthly"
//             },
//           });
//           return;
//         }

//         // ২. পুরাতন ইউজার + ফ্রি ট্রায়াল প্ল্যান
//         if (planName === "trial") {
//           router.replace("/free-trial");
//           return;
//         }

//         // ৩. পুরাতন ইউজার + পেইড প্ল্যান সিলেক্ট করা থাকলে -> ইনস্ট্যান্ট চেকআউট
//         if (planName && validPlans.includes(planName)) {
//           router.replace(
//             `/instant-checkout?plan_name=${planName}&billing_cycle=${billingCycle || "monthly"}`
//           );
//           return;
//         }

//         // ৪. পুরাতন ইউজার + কোনো প্ল্যান সিলেক্ট করা না থাকলে -> হোম স্ক্রিন
//         router.replace("/(tabs)/home");

//       } else {
//         showError(result.message || "An error occurred", "Login Failed");
//       }
//     } catch (error: any) {
//       showError(error.message || "Google sign-in failed", "Login Failed");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   return (
//     <View className="mb-6">
//       {/* Google Login Button */}
//       <TouchableOpacity
//         className="flex-row items-center justify-center bg-white border border-gray-200 rounded-lg py-4 px-6"
//         style={{
//           shadowColor: "#000",
//           shadowOffset: { width: 0, height: 1 },
//           shadowOpacity: 0.05,
//           shadowRadius: 2,
//           elevation: 1,
//         }}
//         onPress={handleGoogleLogin}
//         disabled={isLoading}
//         activeOpacity={0.7}
//       >
//         {isLoading ? (
//           <ActivityIndicator size="small" color="#374151" />
//         ) : (
//           <>
//             <Image
//               className="h-6 w-6"
//               source={require("@/assets/google.png")}
//               resizeMode="contain"
//             />
//             <Text className="ml-3 text-base font-jakarta-medium text-gray-700">
//               Continue with Google
//             </Text>
//           </>
//         )}
//       </TouchableOpacity>
//     </View>
//   );
// };

// export default SocialLogins;
