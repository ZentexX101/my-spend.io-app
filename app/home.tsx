// Home route that displays the signed-in user's financial dashboard.
import HomeDashboard from "@/components/Home/HomeDashboard";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

const HomeScreen = () => {
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-[#003023]"
    >
      <StatusBar style="light" />

      <HomeDashboard />
    </SafeAreaView>
  );
};

export default HomeScreen;
