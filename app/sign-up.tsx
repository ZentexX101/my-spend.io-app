import AuthFooter from "@/components/Authentication/AuthFooter";
import AuthHeader from "@/components/Authentication/AuthHeader";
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
import { useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
  TouchableOpacity,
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
  const router = useRouter();
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-white">
      <KeyboardAvoidingView
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 16,
            paddingBottom: 24,
          }}
        >
          <View className="mt-16">
            {/* logo */}
            <View className="items-center  mb-6">
              <Logo logoHeight={36} logoWidth={153} />
            </View>

            <AuthHeader
              title="Create Account"
              subtitle="Create a Myspend.io account To access all Myspend.io features"
            />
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
            {/* sign up button */}
            <CommonButton
              onPressFunc={handleSignUp}
              buttonText="Create Account"
              condition={loading}
              showLoadingIndicator
            />
            {/* Temporary button for onboarding UI testing */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/onboarding")}
              className="mt-3 items-center justify-center py-2"
            >
              <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryGreen">
                Preview onboarding
              </Text>
            </TouchableOpacity>
            {/* Temporary button for free trial UI testing */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/onboarding?preview=trial")}
              className="items-center justify-center py-2"
            >
              <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryGreen">
                Preview free trial
              </Text>
            </TouchableOpacity>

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
