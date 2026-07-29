import AuthFooter from "@/components/Authentication/AuthFooter";
import Divider from "@/components/Authentication/Divider";
import EmailField from "@/components/Authentication/EmailField";
import ForgetPassButton from "@/components/Authentication/ForgetPassButton";
import PasswordField from "@/components/Authentication/PasswordField";
import PrivacyAndTerms from "@/components/Authentication/PrivacyAndTerms";
import ResendVerifyButton from "@/components/Authentication/ResendVerifyButton";
import CommonButton from "@/components/CommonButton";
import SocialLogins from "@/components/SocialLogin";

import Logo from "@/components/ui/Logo";
import { useSignInForm } from "@/hooks/useSignInForm";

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

const SignInScreen = () => {
  const {
    email,
    setEmail,
    unverifiedUserData,
    setUnverifiedUserData,
    isLoading,
    isResending,
    password,
    setPassword,
    showPassword,
    setShowPassWord,
    handleResendVerification,
    handleSignIn,
    billing_cycle,
    plan_name,
  } = useSignInForm();
  const passwordInputRef = useRef<TextInput>(null);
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
              Sign In
            </Text>
            <Text className="font-PlusJakartaSans-Regular text-[12px] text-primaryGray mb-6 leading-[18px]">
              Sign in to access all Myspend.io features and simplify your
              finances.
            </Text>

            <View style={{ flex: 1 }}>
              <EmailField
                email={email}
                setEmail={setEmail}
                unverifiedUserData={unverifiedUserData}
                setUnverifiedUserData={setUnverifiedUserData}
                passwordInputRef={passwordInputRef}
                isLoading={isLoading}
                isResending={isResending}
              />
              <PasswordField
                password={password}
                setPassword={setPassword}
                showPassword={showPassword}
                isLoading={isLoading}
                isResending={isResending}
                passwordInputRef={passwordInputRef}
                unverifiedUserData={unverifiedUserData}
                setUnverifiedUserData={setUnverifiedUserData}
                setShowPassWord={setShowPassWord}
              />
              <ForgetPassButton
                isLoading={isLoading}
                isResending={isResending}
              />
              <ResendVerifyButton
                isLoading={isLoading}
                isResending={isResending}
                unverifiedUserData={unverifiedUserData}
                handleResendVerification={handleResendVerification}
              />
            </View>
            {/* sign in button */}
            <CommonButton
              onPressFunc={handleSignIn}
              disabledCondition1={isLoading}
              disabledCondition2={isResending}
              activeText="Signing In..."
              inactiveText="Sign In"
              condition={isLoading}
            />
            <Divider />
            <SocialLogins planName={plan_name} billingCycle={billing_cycle} />
            <PrivacyAndTerms />
            <AuthFooter
              isLoading={isLoading}
              isResending={isResending}
              buttonText="Sign up"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SignInScreen;
