import AuthFooter from "@/components/Authentication/AuthFooter";
import ConfirmPasswordField from "@/components/Authentication/ConfirmPasswordField";
import Divider from "@/components/Authentication/Divider";
import EmailField from "@/components/Authentication/EmailField";
import PasswordField from "@/components/Authentication/PasswordField";
import PrivacyAndTerms from "@/components/Authentication/PrivacyAndTerms";
import CommonButton from "@/components/CommonButton";
import SocialLogins from "@/components/SocialLogin";
import Logo from "@/components/ui/Logo";
import { useSignUpForm } from "@/hooks/useSignUpForm";
import React, { useRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SignUpScreen = () => {
  const {
    email,
    setEmail,
    loading,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showConfirmPassword,
    showPassword,
    setShowConfirmPassword,
    setShowPassword,
    handleSignUp,
    plan_name,
    billing_cycle,
  } = useSignUpForm();
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);
  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-white">
      <KeyboardAvoidingView
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16 }}
        >
          <View className="mt-16">
            {/* logo */}
            <View className="items-center  mb-6">
              <Logo logoHeight={36} logoWidth={153} />
            </View>
            <Text className="text-lg font-PlusJakartaSans-Bold-700 text-primaryBlack mb-2">
              Create Account
            </Text>
            <Text className="font-PlusJakartaSans-Regular text-[12px] text-primaryGray mb-6 leading-[18px]">
              Create a Myspend.io account To access all Myspend.io features
            </Text>
            <View style={{ flex: 1 }}>
              <EmailField
                email={email}
                setEmail={setEmail}
                passwordInputRef={passwordInputRef}
                isLoading={loading}
              />
              <PasswordField
                password={password}
                setPassword={setPassword}
                confirmPasswordInputRef={confirmPasswordInputRef}
                showPassword={showPassword}
                setShowPassWord={setShowPassword}
                passwordInputRef={passwordInputRef}
                isLoading={loading}
              />
              <ConfirmPasswordField
                confirmPassword={confirmPassword}
                setConfirmPassword={setConfirmPassword}
                showConfirmPassword={showConfirmPassword}
                isLoading={loading}
                setShowConfirmPassword={setShowConfirmPassword}
                confirmPasswordInputRef={confirmPasswordInputRef}
              />
              <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray leading-normal mb-[32px]">
                Minimum eight characters with a mix of upper/lowercase. One
                number. No spaces.
              </Text>
            </View>
            {/* sign in button */}
            <CommonButton
              onPressFunc={handleSignUp}
              disabledCondition1={loading}
              activeText="Creating..."
              inactiveText="Create Account"
              condition={loading}
            />
            <Divider />
            <SocialLogins planName={plan_name} billingCycle={billing_cycle} />
            <PrivacyAndTerms />
            <AuthFooter isLoading={loading} buttonText="Sign in" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SignUpScreen;
