// One configured update channel; existing alerts take priority over this optional modal.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import useAppUpdate from "@/hooks/useAppUpdate";
import useApkUpdate from "@/hooks/useApkUpdate";
import Constants from "expo-constants";
import { useAuth } from "@/providers/AuthContexProvider";
import { usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Modal, ScrollView, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function AppUpdatePrompt() {
  const { isLoading } = useAuth();
  const { isVisible: alertVisible } = useAlertDialog();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setActive(state === "active");
    });
    return () => subscription.remove();
  }, []);

  const ready = !isLoading && pathname !== "/" && pathname !== "/welcome";
  const channel = Constants.expoConfig?.extra?.appUpdateChannel;
  const playUpdate = useAppUpdate(ready && active && channel === "play");
  const apkUpdate = useApkUpdate(ready && active && channel === "github");
  const update = channel === "github" ? apkUpdate : playUpdate;
  if (!update.available || !active || !ready || alertVisible) return null;

  return (
    <Modal
      transparent
      visible
      animationType={reduceMotion ? "none" : "fade"}
      onRequestClose={update.dismiss}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={update.dismiss}
        className="flex-1 items-center justify-center bg-black/50"
        style={{
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
          paddingLeft: insets.left + 24,
          paddingRight: insets.right + 24,
        }}
      >
        <View
          className="w-full max-w-sm rounded-3xl bg-white"
          style={{
            maxHeight: "100%",
            flexShrink: 1,
            shadowColor: "#212121",
            shadowOpacity: 0.12,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
            elevation: 6,
          }}
        >
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ padding: 24, gap: 16 }}
            bounces={false}
          >
            <View
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              className="h-[52px] w-[52px] items-center justify-center rounded-2xl bg-lightPrimaryGreen"
            >
              <Ionicons
                name="phone-portrait-outline"
                size={36}
                color="#00A46B"
              />
              <View pointerEvents="none" className="absolute top-[17px]">
                <Ionicons name="arrow-up-outline" size={16} color="#00A46B" />
              </View>
            </View>
            <View className="gap-2">
              <Text className="font-PlusJakartaSans-medium-500 text-[10px] tracking-widest text-primaryGray">
                APP UPDATE
              </Text>
              <Text
                accessibilityRole="header"
                className="font-PlusJakartaSans-SemiBold text-xl text-primaryBlack"
              >
                A better MySpend is here
              </Text>
            </View>
            <Text className="font-PlusJakartaSans-Regular text-sm leading-6 text-primaryGray">
              {channel === "github" && apkUpdate.message
                ? apkUpdate.message
                : "Update to the latest version for a smoother experience and the latest improvements."}
            </Text>
            {update.storeVersion && (
              <Text className="self-start rounded-full bg-inputField px-3 py-1.5 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                {channel === "github" ? "Version" : "Store build"}:{" "}
                {update.storeVersion}
              </Text>
            )}
            {update.error && (
              <Text
                accessibilityRole="alert"
                className="rounded-xl bg-destructiveLight p-3 font-PlusJakartaSans-Regular text-sm leading-6 text-destructive"
              >
                {update.error}
              </Text>
            )}
            <View className="h-px bg-inputFieldBorder" />
            <View className="min-h-16 justify-center">
              <CommonButton
                buttonText="Update now"
                leadingIcon={
                  <Ionicons
                    name="download-outline"
                    size={22}
                    color="white"
                    accessible={false}
                  />
                }
                condition={update.busy}
                showLoadingIndicator
                onPressFunc={() => void update.startUpdate()}
              />
            </View>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Later"
              accessibilityState={{ disabled: update.busy }}
              disabled={update.busy}
              onPress={update.dismiss}
              className={`min-h-11 items-center justify-center rounded-xl web:cursor-pointer ${update.busy ? "opacity-50" : ""}`}
            >
              {({ pressed }) => (
                <Text
                  className={`font-PlusJakartaSans-medium-500 text-sm ${pressed ? "text-primaryGreen" : "text-primaryGray"}`}
                >
                  Later
                </Text>
              )}
            </ScalePressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
