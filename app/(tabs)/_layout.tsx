// Configures signed-in tabs and opens the add transaction bottom sheet.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import { Tabs, usePathname, useRouter } from "expo-router";

import { View } from "react-native";

const AppTabsLayout = () => {
  const pathname = usePathname();
  const router = useRouter();

  const isTransactionModalOpen = pathname === "/add-transaction";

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
      tabBar={() => {
        if (isTransactionModalOpen) {
          return null;
        }

        return (
          <View
            className="absolute bottom-0 left-0 right-0"
            pointerEvents="box-none"
          >
            <HomeBottomNavigation
              onAddExpense={() => router.push("/add-transaction")}
            />
          </View>
        );
      }}
    >
      <Tabs.Screen name="home/index" options={{ title: "Home" }} />
    </Tabs>
  );
};

export default AppTabsLayout;
