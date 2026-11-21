import "@/global.css";
import AppProviders from "@/providers/AppProviders";
import SessionNavigator from "@/components/Navigation/SessionNavigator";
import { useFonts } from "expo-font";
import { SplashScreen, usePathname } from "expo-router";
import { useEffect } from "react";

// The root only owns font/splash startup and stable application composition.
void SplashScreen.preventAutoHideAsync().catch(() => {});
export default function RootLayout() {
  const pathname = usePathname();

  // importing fonts
  const [fontsLoaded, fontError] = useFonts({
    "PlusJakartaSans-Regular": require("@/assets/fonts/PlusJakartaSans-Regular.ttf"),
    "PlusJakartaSans-SemiBold": require("@/assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    "PlusJakartaSans-medium-500": require("@/assets/fonts/PlusJakartaSans-Medium.ttf"),
    "PlusJakartaSans-Bold-700": require("@/assets/fonts/PlusJakartaSans-Bold.ttf"),
  });
  const ready = fontsLoaded || Boolean(fontError);
  useEffect(() => {
    // Index waits for the saved welcome flag; Welcome owns its first-run cover.
    if (!ready || pathname === "/" || pathname === "/welcome") return;
    let second: number | null = null;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        void SplashScreen.hideAsync().catch(() => {});
      });
    });
    return () => {
      cancelAnimationFrame(first);
      if (second !== null) cancelAnimationFrame(second);
    };
  }, [ready, pathname]);
  if (!ready) return null;
  return (
    <AppProviders>
      <SessionNavigator />
    </AppProviders>
  );
}
