import AsyncStorage from "@react-native-async-storage/async-storage";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

export default function Index() {
  const [seen, setSeen] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const checkOnboarding = async () => {
      const value = await AsyncStorage.getItem("hasSeenOnboarding");
      setSeen(value);
    };

    checkOnboarding();
  }, []);

  // asyncstorage reading is still not done yet
  if (seen === undefined) {
    return null;
  }

  if (seen === "true") {
    return <Redirect href="/sign-in" />;
  }

  return <Redirect href="/welcome" />;
}
