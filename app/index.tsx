import { useAuth } from "@/providers/AuthContexProvider";
import { sessionRoute } from "@/utils/sessionRoute";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

export default function Index() {
  const { user, isLoading, isAuthenticated, onboardingHandoff } = useAuth();
  const [seen, setSeen] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const checkOnboarding = async () => {
      try {
        const value = await AsyncStorage.getItem("hasSeenOnboarding");
        if (active) setSeen(value);
      } catch {
        if (active) setSeen(null);
      }
    };

    void checkOnboarding();
    return () => {
      active = false;
    };
  }, []);

  // asyncstorage reading is still not done yet
  if (isLoading || seen === undefined) {
    return null;
  }

  if (isAuthenticated)
    return <Redirect href={sessionRoute(user, onboardingHandoff)} />;

  if (seen === "true") {
    return <Redirect href="/sign-in" />;
  }

  return <Redirect href="/welcome" />;
}
