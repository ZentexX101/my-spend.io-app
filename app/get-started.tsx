// Post-onboarding handoff: returned profile is already stored before this route opens.
import CommonButton from "@/components/CommonButton";
import { useAuth } from "@/providers/AuthContexProvider";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function GetStarted() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [leaving, setLeaving] = useState(false);
  const frame = useRef<number | null>(null);
  const pending = useRef(false);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  return (
    <View className="flex-1 justify-center bg-white px-5" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <Text className="text-center font-PlusJakartaSans-Bold-700 text-2xl text-primaryBlack">
        Welcome to MySpend.io,{"\n"}{[user?.firstName, user?.lastName].filter(Boolean).join(" ")}
      </Text>
      <Text className="mb-10 mt-3 text-center font-PlusJakartaSans-Regular text-sm text-primaryBlack">
        Your personalized dashboard is ready. Start exploring today
      </Text>
      {leaving ? (
        <View accessibilityLabel="Opening your dashboard" accessibilityRole="progressbar" className="h-14 rounded-lg bg-inputField" />
      ) : (
        <CommonButton buttonText="Continue" onPressFunc={() => {
          if (pending.current) return;
          pending.current = true;
          setLeaving(true);
          // One handoff frame, no artificial skeleton timer or extra data request.
          frame.current = requestAnimationFrame(() => router.replace("/(tabs)/home"));
        }} />
      )}
    </View>
  );
}
