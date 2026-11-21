// Reads only the existing intro flag; account onboarding eligibility belongs to sessionRoute.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

export default function useSeenOnboarding() {
  const [seen, setSeen] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const readIntroFlag = async () => {
      try {
        const value = await AsyncStorage.getItem("hasSeenOnboarding");
        if (active) setSeen(value);
      } catch {
        if (active) setSeen(null);
      }
    };
    void readIntroFlag();
    return () => {
      active = false;
    };
  }, []);

  return seen;
}
