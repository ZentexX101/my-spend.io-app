// First-run welcome cover only; ordinary routes never mount this component.
import { Image } from "expo-image";
import { SplashScreen } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
const StartupContext = createContext<() => void>(() => {});
export const useStartupReady = () => useContext(StartupContext);
export default function AppStartup({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [laidOut, setLaidOut] = useState(false);
  const [logoReady, setLogoReady] = useState(false);
  const [pageReady, setPageReady] = useState(false);
  const [nativeHidden, setNativeHidden] = useState(false);
  const [finished, setFinished] = useState(false);
  const hiding = useRef(false);
  const markReady = useCallback(() => setPageReady(true), []);
  useEffect(() => {
    if (!laidOut || !logoReady || hiding.current) return;
    hiding.current = true;
    let active = true;
    void SplashScreen.hideAsync()
      .catch(() => {})
      .finally(() => {
        if (active) setNativeHidden(true);
      });
    return () => {
      active = false;
      hiding.current = false;
    };
  }, [laidOut, logoReady]);
  useEffect(() => {
    if (!pageReady || !nativeHidden || finished) return;
    let second: number | null = null;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setFinished(true));
    });
    return () => {
      cancelAnimationFrame(first);
      if (second !== null) cancelAnimationFrame(second);
    };
  }, [pageReady, nativeHidden, finished]);
  return (
    <StartupContext.Provider value={markReady}>
      <View style={styles.root}>
        <View
          style={styles.content}
          pointerEvents={finished ? "auto" : "none"}
          accessibilityElementsHidden={!finished}
          importantForAccessibility={finished ? "auto" : "no-hide-descendants"}
        >
          {children}
        </View>
        {!finished && (
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.cover,
              {
                paddingLeft: insets.left + 16,
                paddingRight: insets.right + 16,
              },
            ]}
            onLayout={() => setLaidOut(true)}
            accessible
            accessibilityLabel="Starting MySpend"
            accessibilityRole="progressbar"
          >
            <Image
              source={require("@/assets/images/branding/splash-logo.png")}
              style={styles.logo}
              contentFit="contain"
              transition={0}
              onDisplay={() => setLogoReady(true)}
              onError={() => setLogoReady(true)}
            />
          </View>
        )}
      </View>
    </StartupContext.Provider>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "white" },
  content: { flex: 1, backgroundColor: "white" },
  cover: {
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  // Match native imageWidth while preserving the supplied PNG's 777:184 geometry.
  logo: { width: 200, aspectRatio: 777 / 184, maxWidth: "100%" },
});
