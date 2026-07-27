import EmailField from "@/components/Authentication/EmailField";
import PasswordField from "@/components/Authentication/PasswordField";

import Logo from "@/components/ui/Logo";
import { useSignInForm } from "@/hooks/useSignInForm";

import React, { useRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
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
    router,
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
          {/* logo */}
          <View className="items-center mt-8 mb-6">
            <Logo logoHeight={36} logoWidth={153} />
          </View>
          <Text className="text-lg font-Manrope-Bold text-primaryBlack mb-2">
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
            {/* forgot pasword button */}
            <View className="mb-[32px] items-center flex-grow">
              <TouchableOpacity
                onPress={() => router.push("/forgot-password")}
                disabled={isResending || isLoading}
              >
                <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryGray leading-normal">
                  Forget Password?
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SignInScreen;
