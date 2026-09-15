import AuthHeader from "@/components/Authentication/AuthHeader";
import OtpInput from "@/components/Authentication/OtpInput";
import ResendOtpFooter from "@/components/Authentication/ResendOtpFooter";
import CommonButton from "@/components/CommonButton";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useOtp } from "@/hooks/useOtp";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const OtpScreen = () => {
  const {
    otp,
    handleKeyPress,
    handleOtpChange,
    inputRefs,
    handleResend,
    handleSubmit,
    resendMutation,
    verifyMutation,
  } = useOtp();
  const router = useRouter();
  const { showError } = useAlertDialog();
  const [email, setEmail] = useState("");

  // fetching the stored email from forgot password page from local storage
  useEffect(() => {
    const getEmail = async () => {
      const storedEmail = await AsyncStorage.getItem("reset_email");
      if (storedEmail) {
        setEmail(storedEmail);
      } else {
        showError("Please enter your email first");
        router.replace("/forgot-password");
      }
    };
    getEmail();
  }, []);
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
            paddingTop: 200,
            alignItems: "center",
            paddingBottom: 24,
          }}
        >
          {/* card */}
          <View
            className="rounded-2xl border border-inputFieldBorder bg-white py-10 shadow-black px-4 w-full max-w-[350px] mx-4"
            style={{
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.05,
              shadowRadius: 12.5,
              elevation: 1,
            }}
          >
            <AuthHeader
              title="Verify your email"
              subtitle={`We just sent a 6-digit code to \n ${email}, enter It below`}
              centered
            />

            <OtpInput
              otp={otp}
              inputRefs={inputRefs}
              onChange={handleOtpChange}
              onKeyPress={handleKeyPress}
              disabled={verifyMutation.isPending}
            />
            <ResendOtpFooter
              isResending={resendMutation.isPending}
              onResend={handleResend}
              email={email}
            />
            {/* verify email button */}
            <CommonButton
              onPressFunc={() => handleSubmit(email)}
              buttonText="Verify email"
              condition={verifyMutation.isPending}
              showLoadingIndicator
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default OtpScreen;
