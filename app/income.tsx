// Displays My Income; its entrance transition is owned by the root navigator.
import IncomeScreen from "@/components/Income/IncomeScreen";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

export default function IncomeRoute() {
  const isFocused = useIsFocused();

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-white">
      {isFocused && <StatusBar style="dark" />}
      <IncomeScreen />
    </SafeAreaView>
  );
}
