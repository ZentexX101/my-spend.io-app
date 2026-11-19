import DataCollection from "@/components/Onboarding/DataCollection";
import InterestedFeatures from "@/components/Onboarding/InterestedFeatures";
import MainGoal from "@/components/Onboarding/MainGoal";
import { useCompleteOnboarding } from "@/hooks/useCompleteOnboarding";
import type { OnboardingFormData } from "@/types/Onboarding";
import { useState, useCallback } from "react";
import { BackHandler, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";

const OnboardingScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Keeps selected data while moving between onboarding steps.
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);

  const { mutate: completeOnboarding, isPending } = useCompleteOnboarding({
    // Open Welcome only after the returned profile reaches native storage.
    onCompleted: () => router.replace("../get-started"),
  });

  useFocusEffect(
    useCallback(() => {
      const handleBackPress = () => {
        if (step > 1) {
          setStep((currentStep) => (currentStep - 1) as 1 | 2 | 3);
        }

        // Preserve onboarding's existing step-1 exit restriction.
        return true;
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        handleBackPress,
      );

      return () => subscription.remove();
    }, [step]),
  );

  const handleDataCollectionContinue = (formData: OnboardingFormData) => {
    completeOnboarding({
      ...formData,
      selectedGoals,
      selectedFeatures,
    });
  };

  return (
    <View style={{ paddingTop: insets.top, paddingBottom: insets.bottom }} className="flex-1 bg-white">
      <View className="flex-1 px-5 pt-10">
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
        ) : null}
      </View>
    </View>
  );
};

export default OnboardingScreen;
