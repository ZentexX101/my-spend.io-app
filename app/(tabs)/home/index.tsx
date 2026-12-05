import { useAuth } from "@/providers/AuthContexProvider";
import { useEffect } from "react";
// Applies consistent safe-area padding around the Home dashboard.
import HomeDashboard from "@/components/Home/HomeDashboard";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function HomeScreen() {
  const { finishOnboardingHandoff } = useAuth();
  useEffect(() => {
    finishOnboardingHandoff();
  }, [finishOnboardingHandoff]);
  const { top, left, right } = useSafeAreaInsets();

  return (
    <View
      className="flex-1 bg-homeHeader"
      style={{
        paddingTop: top,
        paddingLeft: left,
        paddingRight: right,
      }}
    >
      <StatusBar style="light" />
      <HomeDashboard />
    </View>
  );
}
