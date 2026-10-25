// Configures the signed-in tab shell and overlays the custom Home navigation bar.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { Tabs } from "expo-router";
import { View } from "react-native";

const AppTabsLayout = () => {
  const { showInfo } = useAlertDialog();

  const showAddExpensePlaceholder = () => {
    showInfo("The add expense form will be connected next.", "Add Expense");
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
      tabBar={() => (
        <View
          className="absolute bottom-0 left-0 right-0"
          pointerEvents="box-none"
        >
          <HomeBottomNavigation onAddExpense={showAddExpensePlaceholder} />
        </View>
      )}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
    </Tabs>
  );
};

export default AppTabsLayout;
