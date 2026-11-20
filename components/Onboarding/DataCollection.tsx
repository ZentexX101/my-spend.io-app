import CountryCurrencyPicker, {
  type PickerAnchor,
  type PickerOption,
} from "@/components/Onboarding/CountryCurrencyPicker";
import OnboardingSelectField from "@/components/Onboarding/OnboardingSelectField";
import OnboardingTextField from "@/components/Onboarding/OnboardingTextField";
import OnboardingYesNoField from "@/components/Onboarding/OnboardingYesNoField";
import CommonButton from "@/components/CommonButton";
import type { OnboardingFormData } from "@/types/Onboarding";
import { COUNTRIES } from "@/utils/constants/country";
import React, { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";

interface DataCollectionProps {
  isSubmitting: boolean;
  onContinue: (data: OnboardingFormData) => void;
}

type FormErrors = Partial<
  Record<
    "firstName" | "lastName" | "mobileNumber" | "country" | "currency",
    string
  >
>;

const countryOptions: PickerOption[] = COUNTRIES.map((country) => ({
  label: country.label,
  value: country.value,
  subLabel: country.phoneCode,
}));

// Removes duplicate currencies, such as USD used by multiple countries.
const currencyOptions: PickerOption[] = Array.from(
  new Map(
    COUNTRIES.map((country) => [
      country.currencyCode,
      {
        label: country.currencyCode,
        value: country.currencyCode,
        subLabel: country.currencySymbol,
      },
    ]),
  ).values(),
);

const DataCollection = ({ isSubmitting, onContinue }: DataCollectionProps) => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [country, setCountry] = useState("");
  const [currency, setCurrency] = useState("");
  const [haveLoanDebt, setHaveLoanDebt] = useState<boolean | null>(null);
  const [haveActiveSubscription, setHaveActiveSubscription] = useState<
    boolean | null
  >(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [isCountryPickerOpen, setIsCountryPickerOpen] = useState(false);
  const [isCurrencyPickerOpen, setIsCurrencyPickerOpen] = useState(false);
  const [pickerAnchor, setPickerAnchor] = useState<PickerAnchor | null>(null);

  // References the actual select buttons, not their label/error wrappers.
  const countryFieldRef = useRef<React.ComponentRef<typeof View>>(null);

  const currencyFieldRef = useRef<React.ComponentRef<typeof View>>(null);

  const clearError = (field: keyof FormErrors) => {
    setErrors((previousErrors) => ({
      ...previousErrors,
      [field]: undefined,
    }));
  };

  const closePicker = () => {
    setIsCountryPickerOpen(false);
    setIsCurrencyPickerOpen(false);
    setPickerAnchor(null);
  };

  const openCountryPicker = () => {
    clearError("country");

    // Waits for the layout to finish before measuring the button position.
    requestAnimationFrame(() => {
      countryFieldRef.current?.measureInWindow((x, y, width, height) => {
        setPickerAnchor({ x, y, width, height });
        setIsCurrencyPickerOpen(false);
        setIsCountryPickerOpen(true);
      });
    });
  };

  const openCurrencyPicker = () => {
    clearError("currency");

    requestAnimationFrame(() => {
      currencyFieldRef.current?.measureInWindow((x, y, width, height) => {
        setPickerAnchor({ x, y, width, height });
        setIsCountryPickerOpen(false);
        setIsCurrencyPickerOpen(true);
      });
    });
  };

  const handleCountrySelect = (option: PickerOption) => {
    const selectedCountry = COUNTRIES.find(
      (item) => item.value === option.value,
    );

    if (!selectedCountry) return;

    // Sets the country's default currency automatically.
    setCountry(selectedCountry.value);
    setCurrency(selectedCountry.currencyCode);

    setErrors((previousErrors) => ({
      ...previousErrors,
      country: undefined,
      currency: undefined,
    }));
  };

  const handleContinue = () => {
    const newErrors: FormErrors = {};

    if (!firstName.trim()) {
      newErrors.firstName = "First name is required.";
    }

    if (!lastName.trim()) {
      newErrors.lastName = "Last name is required.";
    }

    if (!country) {
      newErrors.country = "Please select a country.";
    }

    if (!currency) {
      newErrors.currency = "Please select a currency.";
    }
    if (!mobileNumber.trim())
      newErrors.mobileNumber =
        "Mobile number is required to complete your profile.";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    onContinue({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      mobileNumber: mobileNumber.trim(),
      country,
      currency,
      haveLoanDebt,
      haveActiveSubscription,
    });
  };

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text className="mt-2 text-center font-PlusJakartaSans-Bold-700 text-xl text-primaryBlack">
          Tell Us about Yourself
        </Text>

        <Text className="mb-7 mt-2 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray">
          {"We'll help you get the most out of My Spend.io."}
        </Text>

        <View className="flex-row gap-3">
          <View className="flex-1">
            <OnboardingTextField
              label="First Name"
              value={firstName}
              placeholder="First Name"
              errorMessage={errors.firstName}
              onChangeText={(text) => {
                setFirstName(text);
                clearError("firstName");
              }}
            />
          </View>

          <View className="flex-1">
            <OnboardingTextField
              label="Last Name"
              value={lastName}
              placeholder="Last Name"
              errorMessage={errors.lastName}
              onChangeText={(text) => {
                setLastName(text);
                clearError("lastName");
              }}
            />
          </View>
        </View>

        <OnboardingTextField
          label="Mobile Number"
          value={mobileNumber}
          placeholder="Enter your mobile number"
          keyboardType="phone-pad"
          onChangeText={setMobileNumber}
          errorMessage={errors.mobileNumber}
        />

        <View className="flex-row gap-3">
          <View className="flex-1">
            <OnboardingSelectField
              ref={countryFieldRef}
              label="Country Name"
              value={country}
              placeholder="Select country"
              errorMessage={errors.country}
              onPress={openCountryPicker}
            />

            <CountryCurrencyPicker
              visible={isCountryPickerOpen}
              anchor={pickerAnchor}
              data={countryOptions}
              selectedValue={country}
              onClose={closePicker}
              onSelect={handleCountrySelect}
            />
          </View>

          <View className="flex-1">
            <OnboardingSelectField
              ref={currencyFieldRef}
              label="Currency"
              value={currency}
              placeholder="Select currency"
              errorMessage={errors.currency}
              onPress={openCurrencyPicker}
            />

            <CountryCurrencyPicker
              visible={isCurrencyPickerOpen}
              anchor={pickerAnchor}
              data={currencyOptions}
              selectedValue={currency}
              onClose={closePicker}
              onSelect={(option) => {
                setCurrency(option.value);
                clearError("currency");
              }}
            />
          </View>
        </View>

        <OnboardingYesNoField
          question="Do you have any loans or debts?"
          value={haveLoanDebt}
          onChange={setHaveLoanDebt}
        />

        <OnboardingYesNoField
          question="Do you have any active subscriptions?"
          value={haveActiveSubscription}
          onChange={setHaveActiveSubscription}
        />

        <View className="mt-4">
          <CommonButton
            buttonText="Continue"
            condition={isSubmitting}
            showLoadingIndicator
            onPressFunc={handleContinue}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default DataCollection;
