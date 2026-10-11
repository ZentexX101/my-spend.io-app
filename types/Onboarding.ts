// Represents data collected from the onboarding form.
export interface OnboardingFormData {
  firstName: string;
  lastName: string;
  mobileNumber: string;
  country: string;
  currency: string;
  haveLoanDebt: boolean | null;
  haveActiveSubscription: boolean | null;
}

// Represents all data required to complete onboarding.
export interface CompleteOnboardingInput extends OnboardingFormData {
  selectedGoals: string[];
  selectedFeatures: string[];
}
