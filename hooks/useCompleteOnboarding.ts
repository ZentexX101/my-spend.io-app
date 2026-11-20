import { updateUserProfile } from "@/api/apis/userService";
import { useAuth } from "@/providers/AuthContexProvider";
import type { CompleteOnboardingInput } from "@/types/Onboarding";
import { COUNTRIES } from "@/utils/constants/country";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useMutation } from "@tanstack/react-query";
import { useAlertDialog } from "./useAlertDialog";
import { onboardingComplete } from "@/utils/sessionRoute";

interface UseCompleteOnboardingOptions {
  onCompleted?: () => void;
}

export const useCompleteOnboarding = (
  options: UseCompleteOnboardingOptions = {},
) => {
  const { user, completeOnboardingProfile } = useAuth();
  const { showError } = useAlertDialog();

  return useMutation({
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    mutationFn: async (input: CompleteOnboardingInput) => {
      const selectedCountry = COUNTRIES.find(
        (country) => country.value === input.country,
      );

      // Removes leading zero before adding the selected country phone code.
      const localPhoneNumber = input.mobileNumber.replace(/^0+/, "");

      const payload = {
        firstName: input.firstName,
        lastName: input.lastName,
        phone: localPhoneNumber
          ? `${selectedCountry?.phoneCode ?? ""}${localPhoneNumber}`
          : (user?.phone ?? null),
        country: input.country,
        currency: input.currency,
        userTimeZone: selectedCountry?.timeZone ?? user?.userTimeZone ?? "UTC",
        additionalInformation: {
          mainGoal: input.selectedGoals,
          interestedFeature: input.selectedFeatures,
          haveLoanDebt:
            input.haveLoanDebt ??
            user?.additionalInformation?.haveLoanDebt ??
            false,
          haveActiveSubscription:
            input.haveActiveSubscription ??
            user?.additionalInformation?.haveActiveSubscription ??
            false,
        },
      };

      return updateUserProfile(payload);
    },

    onSuccess: async (updatedUser) => {
      // Updates React state and AsyncStorage without changing the auth token.
      if (!onboardingComplete(updatedUser))
        throw Error(
          "Your profile is incomplete. Check mobile number, country and currency before continuing.",
        );
      await completeOnboardingProfile(updatedUser);

      options.onCompleted?.();
    },

    onError: (error: unknown) => {
      showError(
        getErrorMessage(
          error,
          "Failed to save onboarding information. Please try again.",
        ),
        "Onboarding Failed",
      );
    },
  });
};
