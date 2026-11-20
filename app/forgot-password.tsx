import { useAuth } from "@/providers/AuthContexProvider";
import AuthHeader from "@/components/Authentication/AuthHeader";
import EmailField from "@/components/Authentication/EmailField";
import CommonButton from "@/components/CommonButton";
import Logo from "@/components/ui/Logo";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useForgotPassword } from "@/hooks/useForgotPassword";
import { isValidEmail } from "@/utils/validators/emailValidator";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ForgetPasswordScreen = () => {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email || "");
  const { mutate: sendForgotPasswordEmail, isPending } = useForgotPassword();
  const { showError } = useAlertDialog();

  const handleSend = () => {
    if (!email.trim()) {
      showError("Please enter your email address", "Missing Information");
      return;
    }
    if (!isValidEmail(email)) {
      showError(
        "Please enter a valid email address (example@domain.com)",
        "Invalid Email",
      );
      return;
    }
    sendForgotPasswordEmail({ email: email.trim() });
  };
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
            paddingBottom: 24,
          }}
        >
          <View style={{ paddingHorizontal: 16 }}>
            {/* logo */}
            <View className="items-center  mb-12" style={{ marginTop: 120 }}>
              <Logo />
            </View>

            {/* card */}
            <View
              className="rounded-2xl border border-inputFieldBorder bg-white py-10 shadow-black px-4 "
              style={{
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.05,
                shadowRadius: 12.5,
                elevation: 1,
              }}
            >
              <AuthHeader
                title="Forget Password"
                subtitle="Enter your email, and we'll send you simple steps to reset your password."
                needDivider={true}
              />

              <EmailField
                setEmail={setEmail}
                email={email}
                isLoading={isPending}
                containerClassName="mb-6"
                onSubmitEditing={handleSend}
                returnKeyType="send"
              />
              {/* otp send button to email */}
              <CommonButton
                onPressFunc={handleSend}
                condition={isPending}
                buttonText="Send"
                showLoadingIndicator
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ForgetPasswordScreen;
