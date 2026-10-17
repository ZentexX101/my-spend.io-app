import DataCollection from "@/components/Onboarding/DataCollection";
import FreeTrialStep from "@/components/Onboarding/FreeTrialStep";
import InterestedFeatures from "@/components/Onboarding/InterestedFeatures";
import MainGoal from "@/components/Onboarding/MainGoal";
import { useCompleteOnboarding } from "@/hooks/useCompleteOnboarding";
import type { OnboardingFormData } from "@/types/Onboarding";
import { useEffect, useState } from "react";
import { BackHandler, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

const OnboardingScreen = () => {
  const router = useRouter();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  // Controls which onboarding screen is currently visible.
  // const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  // Opens step 4 directly only when testing the trial page.
  const [step, setStep] = useState<1 | 2 | 3 | 4>(() =>
    preview === "trial" ? 4 : 1,
  );

  // Keeps selected data while moving between onboarding steps.
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);

  const { mutate: completeOnboarding, isPending } = useCompleteOnboarding({
    // Opens the trial screen after the profile update succeeds.
    onCompleted: () => setStep(4),
  });

  useEffect(() => {
    // Handles Android hardware back button navigation.
    const handleBackPress = () => {
      if (step > 1) {
        setStep((currentStep) => (currentStep - 1) as 1 | 2 | 3);
        return true;
      }

      // Prevents the user from leaving onboarding from step 1.
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBackPress,
    );

    return () => backHandler.remove();
  }, [step]);

  const handleDataCollectionContinue = (formData: OnboardingFormData) => {
    completeOnboarding({
      ...formData,
      selectedGoals,
      selectedFeatures,
    });
  };

  const handleStartTrial = () => {
    // Trial activation and home navigation will be added with subscription screens.
    router.replace("/home");
    console.log("Start free trial");
  };

  const handleSeePlans = () => {
    // Plan navigation will be added after the subscription plan screen exists.
    router.replace("/home");
    console.log("See all plans");
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className={`flex-1 ${step === 4 ? "bg-primaryGreen" : "bg-white"}`}
    >
      <View className={`flex-1 ${step === 4 ? "" : "px-5 pt-10"}`}>
        {/* Hide the progress indicator on the trial screen. */}
        {step < 4 && (
          // Onboarding progress indicator */
          <View className="mb-8 flex-row h-7 w-full items-center gap-5">
            <TouchableOpacity
              onPress={() => setStep(1)}
              className={`h-7 w-7 items-center justify-center rounded-full ${
                step === 1
                  ? "bg-primaryGreen"
                  : "border border-primaryGreen bg-lightPrimaryGreen"
              }`}
            >
              <Text
                className={`font-PlusJakartaSans-SemiBold text-xs ${
                  step === 1 ? "text-white" : "text-primaryBlack"
                }`}
              >
                1
              </Text>
            </TouchableOpacity>

            {/* First progress line */}
            <View className=" h-[2px]  flex-1 bg-primaryGreen" />

            <TouchableOpacity
              disabled={step < 2}
              onPress={() => setStep(2)}
              className={`h-7 w-7 items-center justify-center rounded-full ${
                step === 2
                  ? "bg-primaryGreen"
                  : "border border-primaryGreen bg-lightPrimaryGreen"
              }`}
            >
              <Text
                className={`font-PlusJakartaSans-SemiBold text-xs ${
                  step === 2 ? "text-white" : "text-primaryBlack"
                }`}
              >
                2
              </Text>
            </TouchableOpacity>

            {/* Second progress line */}
            <View
              className={` flex-1  bg-primaryGreen ${
                step === 3 ? "h-[2px]" : "h-px"
              }`}
            />

            <Text
              className={`font-PlusJakartaSans-SemiBold text-xs ${
                step === 3 ? "text-primaryGreen" : "text-primaryBlack"
              }`}
            >
              Complete
            </Text>
          </View>
        )}

        {/* Renders the current onboarding step. */}
        {step === 1 ? (
          <MainGoal
            selectedGoals={selectedGoals}
            onSelectedGoalsChange={setSelectedGoals}
            onContinue={() => setStep(2)}
          />
        ) : step === 2 ? (
          <InterestedFeatures
            selectedFeatures={selectedFeatures}
            onSelectedFeaturesChange={setSelectedFeatures}
            onContinue={() => setStep(3)}
          />
        ) : step === 3 ? (
          <DataCollection
            isSubmitting={isPending}
            onContinue={handleDataCollectionContinue}
          />
        ) : (
          <FreeTrialStep
            onStartTrial={handleStartTrial}
            onSeePlans={handleSeePlans}
          />
        )}
      </View>
    </SafeAreaView>
  );
};

export default OnboardingScreen;
