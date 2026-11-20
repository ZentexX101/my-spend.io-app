// reset email password page
import AuthHeader from "@/components/Authentication/AuthHeader";
import ConfirmPasswordField from "@/components/Authentication/ConfirmPasswordField";
import PasswordField from "@/components/Authentication/PasswordField";
import CommonButton from "@/components/CommonButton";
import Logo from "@/components/ui/Logo";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useResetPassword } from "@/hooks/useResetPassword";
import { getPasswordReset } from "@/utils/passwordResetSession";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ResetPasswordScreen = () => {
  const router = useRouter();
  const { showError } = useAlertDialog();
  const scrollRef = useRef<ScrollView>(null);
  const [email] = useState(() => getPasswordReset()?.email || null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const newPasswordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  const { mutate: submitResetPassword, isPending } = useResetPassword();

  useEffect(() => {
    if (!getPasswordReset()?.token) {
      showError(
        "Your reset session has expired. Please start again.",
        "Session Expired",
        () => router.replace("/forgot-password"),
      );
    }
  }, [router, showError]);

  const handleSubmit = () => {
    if (!email) {
      showError(
        "Your reset session has expired. Please start again.",
        "Session Expired",
      );
      return;
    }

    if (!newPassword || !confirmPassword) {
      showError("Please fill in both password fields.", "Missing Information");
      return;
    }

    if (
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/.test(
        newPassword,
      )
    ) {
      showError(
        "Use at least 10 characters with uppercase, lowercase, a number and a special character.",
        "Weak Password",
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      showError("Passwords do not match.", "Password Mismatch");
      return;
    }

    submitResetPassword({
      newPassword,
    });
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
        >
          <View className="flex-1 items-center justify-center px-5">
            <View className="mb-10 items-center">
              <Logo logoHeight={36} logoWidth={153} />
            </View>

            <View
              className="rounded-2xl border border-inputFieldBorder bg-white py-10 shadow-black px-5 w-full max-w-[350px]"
              style={{
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.05,
                shadowRadius: 12.5,
                elevation: 1,
              }}
            >
              <AuthHeader
                title="Reset Password"
                subtitle="Set a new password for your MySpend account using the form below."
                needDivider
              />

              <PasswordField
                label="New Password"
                password={newPassword}
                setPassword={setNewPassword}
                showPassword={showNewPassword}
                setShowPassWord={setShowNewPassword}
                isLoading={isPending}
                passwordInputRef={newPasswordRef}
                confirmPasswordInputRef={confirmPasswordRef}
              />

              <ConfirmPasswordField
                confirmPassword={confirmPassword}
                setConfirmPassword={setConfirmPassword}
                showConfirmPassword={showConfirmPassword}
                setShowConfirmPassword={setShowConfirmPassword}
                isLoading={isPending}
                confirmPasswordInputRef={confirmPasswordRef}
                onFocus={() => {
                  setTimeout(() => {
                    scrollRef.current?.scrollToEnd({ animated: true });
                  }, 150);
                }}
              />

              <View className="mt-8">
                <CommonButton
                  onPressFunc={handleSubmit}
                  buttonText="Submit"
                  condition={isPending}
                  showLoadingIndicator
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ResetPasswordScreen;
