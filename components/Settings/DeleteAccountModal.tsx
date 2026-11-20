// Existing two-step design now requests/verifies email OTP, then separately confirms scheduled deletion.
import LogoutIcon from "@/assets/icons/settings/logout.svg";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAccountDeletion } from "@/hooks/useAccountDeletion";
import {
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
  const flow = useAccountDeletion(onClose);
  const { step, otp, feedback, close, busy } = flow;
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
            accessibilityLabel="Close account deletion"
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
                      {flow.sent
                        ? "A verification code was sent to"
                        : "Send a verification code to"}{" "}
                      {email || "your account"}.
                    </Text>
                    <Text className="mb-2 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                      Verification code
                    </Text>
                    <TextInput
                      accessibilityLabel="6-digit verification code"
                      value={otp}
                      onChangeText={flow.setOtp}
                      editable={!busy}
                      maxLength={6}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      placeholderTextColor="#545454"
                      className="mb-3 min-h-12 rounded-lg border border-inputFieldBorder bg-inputField px-3 font-PlusJakartaSans-Regular text-base text-primaryBlack"
                    />
                    <CommonButton
                      buttonText={
                        busy
                          ? "Please wait..."
                          : flow.sent
                            ? "Verify code"
                            : "Send code"
                      }
                      disabledCondition1={busy}
                      onPressFunc={flow.sent ? flow.verify : flow.send}
                    />
                    <ScalePressable
                      accessibilityRole="button"
                      onPress={flow.send}
                      disabled={busy}
                      className="min-h-11 justify-center"
                    >
                      <Text className="text-center font-PlusJakartaSans-Regular text-xs text-primaryGreen">
                        Resend code
                      </Text>
                    </ScalePressable>
                  </>
                ) : (
                  <>
                    <Text className="mb-4 font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                      Your account will be scheduled for deletion. Archive
                      processing happens later; this does not promise permanent
                      erasure of all data at exactly 30 days.
                    </Text>
                    <Text className="mb-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                      Confirm only if you want to schedule account deletion.
                    </Text>
                    <View className="gap-3">
                      <CommonButton
                        variant="destructive"
                        buttonText={busy ? "Please wait..." : "Delete Account"}
                        disabledCondition1={busy}
                        onPressFunc={flow.remove}
                      />
                      <CommonButton
                        variant="secondary"
                        buttonText="No, Keep It"
                        disabledCondition1={busy}
                        onPressFunc={close}
                      />
                      <ScalePressable
                        accessibilityRole="button"
                        onPress={flow.back}
                        disabled={busy}
                        className="min-h-11 justify-center"
                      >
                        <Text className="text-center text-xs text-primaryGreen">
                          Back to verification code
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
