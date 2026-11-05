// Displays My Expense; its entrance transition is owned by the root navigator.
import ExpenseScreen from "@/components/Expense/ExpenseScreen";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ExpenseRoute() {
  const isFocused = useIsFocused();

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-white">
      {isFocused && <StatusBar style="dark" />}
      <ExpenseScreen />
    </SafeAreaView>
  );
}
