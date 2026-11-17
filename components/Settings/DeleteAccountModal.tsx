// UI-only OTP/confirmation preview: never sends codes or mutates a session.
import LogoutIcon from "@/assets/icons/settings/logout.svg";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, {
  FadeInLeft,
  FadeInRight,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DeleteAccountModal({
  email,
  onClose,
}: {
  email?: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [step, setStep] = useState<"otp" | "confirm">("otp");
  const [otp, setOtp] = useState("");
  const [feedback, setFeedback] = useState("");
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  const changeStep = (next: typeof step) => {
    Keyboard.dismiss();
    setFeedback("");
    setStep(next);
  };
  return (
    <Modal
      transparent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={close}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View className="flex-1 justify-center px-5">
          <Pressable
            accessibilityLabel="Close account deletion preview"
            onPress={close}
            className="absolute inset-0 bg-black/45"
          />
          <View
            accessibilityViewIsModal
            className="max-h-[90%] w-full max-w-md self-center overflow-hidden rounded-xl bg-dialogSurface"
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 16 }}
            >
              <View className="mb-3 flex-row items-center justify-between">
                <View className="rounded-lg bg-destructiveLight p-2">
                  <LogoutIcon color="#DC4540" />
                </View>
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={close}
                  className="h-11 w-11 items-center justify-center"
                >
                  <Text className="text-xl text-primaryGray">×</Text>
                </ScalePressable>
              </View>
              <Text className="mb-3 font-PlusJakartaSans-SemiBold text-xs text-primaryGreen">
                Design preview · API not connected
              </Text>
              <Animated.View
                key={step}
                entering={
                  reduced
                    ? undefined
                    : step === "confirm"
                      ? FadeInRight.duration(300)
                      : FadeInLeft.duration(300)
                }
              >
                <Text
                  accessibilityRole="header"
                  className="mb-2 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
                >
                  {step === "otp" ? "Verify your email" : "Delete Account"}
                </Text>
                {step === "otp" ? (
                  <>
                    <Text className="mb-4 font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                      A 6-digit email code will be required for{" "}
                      {email || "your account"}. No code has been sent in this
                      preview.
                    </Text>
                    <Text className="mb-2 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                      Verification code
                    </Text>
                    <TextInput
                      accessibilityLabel="6-digit verification code"
                      value={otp}
                      onChangeText={(value) => {
                        setOtp(value.replace(/\D/g, "").slice(0, 6));
                        setFeedback("");
                      }}
                      maxLength={6}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      placeholderTextColor="#545454"
                      className="mb-3 min-h-12 rounded-lg border border-inputFieldBorder bg-inputField px-3 font-PlusJakartaSans-Regular text-base text-primaryBlack"
                    />
                    <CommonButton
                      buttonText="Verify code"
                      onPressFunc={() =>
                        setFeedback(
                          otp.length !== 6
                            ? "Enter a 6-digit code. Verification will be available after API integration."
                            : "Verification is not connected. This code has not been verified.",
                        )
                      }
                    />
                    <ScalePressable
                      accessibilityRole="button"
                      onPress={() =>
                        setFeedback(
                          "Resend will be available after API integration. No email has been sent.",
                        )
                      }
                      className="min-h-11 justify-center"
                    >
                      <Text className="text-center font-PlusJakartaSans-Regular text-xs text-primaryGreen">
                        Resend code
                      </Text>
                    </ScalePressable>
                    <ScalePressable
                      accessibilityRole="button"
                      onPress={() => changeStep("confirm")}
                      className="min-h-11 justify-center"
                    >
                      <Text className="text-center font-PlusJakartaSans-Regular text-xs text-primaryGray">
                        Preview confirmation design (no verification)
                      </Text>
                    </ScalePressable>
                  </>
                ) : (
                  <>
                    <Text className="mb-4 font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                      Your account will be permanently deleted after 30 days.
                      You can log in during this period to restore your account.
                    </Text>
                    <Text className="mb-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                      Preview only. This action cannot delete your account.
                    </Text>
                    <View className="gap-3">
                      <CommonButton
                        variant="destructive"
                        buttonText="Delete Account"
                        onPressFunc={() =>
                          setFeedback(
                            "Account deletion is not connected. Your account and data have not changed.",
                          )
                        }
                      />
                      <CommonButton
                        variant="secondary"
                        buttonText="No, Keep It"
                        onPressFunc={close}
                      />
                      <ScalePressable
                        accessibilityRole="button"
                        onPress={() => changeStep("otp")}
                        className="min-h-11 justify-center"
                      >
                        <Text className="text-center text-xs text-primaryGreen">
                          Back to code preview
                        </Text>
                      </ScalePressable>
                    </View>
                  </>
                )}
              </Animated.View>
              {!!feedback && (
                <Text
                  accessibilityLiveRegion="polite"
                  className="mt-3 font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray"
                >
                  {feedback}
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
