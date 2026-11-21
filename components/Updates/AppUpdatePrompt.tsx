// One configured update channel; existing alerts take priority over this optional modal.
import CommonButton from "@/components/CommonButton";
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
        className="flex-1 items-center justify-center bg-black/50 px-6"
        style={{
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <ScrollView
          className="w-full max-w-sm rounded-2xl bg-white"
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ padding: 24, gap: 16 }}
          bounces={false}
        >
          <Text
            accessibilityRole="header"
            className="font-PlusJakartaSans-SemiBold text-xl text-primaryBlack"
          >
            Update Available
          </Text>
          <Text className="font-PlusJakartaSans-Regular text-sm leading-6 text-primaryGray">
            {channel === "github" && apkUpdate.message
              ? apkUpdate.message
              : "A new version of MySpend is available. Update now for the latest features and improvements."}
          </Text>
          {update.storeVersion && (
            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
              {channel === "github" ? "Version" : "Store build"}:{" "}
              {update.storeVersion}
            </Text>
          )}
          {update.error && (
            <Text
              accessibilityRole="alert"
              className="font-PlusJakartaSans-Regular text-sm text-destructive"
            >
              {update.error}
            </Text>
          )}
          <CommonButton
            buttonText={channel === "github" ? "Download update" : "Update Now"}
            condition={update.busy}
            showLoadingIndicator
            onPressFunc={() => void update.startUpdate()}
          />
          <CommonButton
            buttonText="Later"
            variant="secondary"
            disabledCondition1={update.busy}
            onPressFunc={update.dismiss}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}
