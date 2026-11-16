// Paint a small shell first, then prepare Settings behind its body skeleton.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import SettingsSkeleton from "@/components/Settings/SettingsSkeleton";
import { useIsFocused, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type PreparedScreen = ComponentType<{ onReady?: () => void }>;

export default function SettingsRoute() {
  const router = useRouter();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [shellLaidOut, setShellLaidOut] = useState(false);
  const [Screen, setScreen] = useState<PreparedScreen | null>(null);
  const [ready, setReady] = useState(false);
  const leavingRef = useRef(false);

  useEffect(() => {
    if (!focused) return;
    leavingRef.current = false;
    if (!shellLaidOut || Screen) return;
    let active = true;
    // Let the native shell receive layout before evaluating/mounting menu content.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!active || leavingRef.current) return;

        // Static require stays in Metro's bundle; it creates no lazy network chunk.
        const module =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require("@/components/Settings/SettingsScreen") as typeof import("@/components/Settings/SettingsScreen");
        setScreen(() => module.default);
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [focused, shellLaidOut, Screen]);

  const reveal = useCallback(() => {
    setReady(true);
  }, []);

  const leave = (action: () => void) => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    action();
  };
  const goHome = () =>
    leave(() => {
      const state = navigation.getState();
      const previousRoute = state ? state.routes[state.index - 1] : undefined;
      if (previousRoute?.name === "(tabs)" && navigation.canGoBack())
        navigation.goBack();
      else router.dismissTo("/(tabs)/home");
    });

  return (
    <View className="flex-1 bg-white">
      {Screen && (
        <View
          style={[StyleSheet.absoluteFillObject, { opacity: ready ? 1 : 0 }]}
          pointerEvents={ready ? "auto" : "none"}
          accessibilityElementsHidden={!ready}
          importantForAccessibility={ready ? "auto" : "no-hide-descendants"}
        >
          <Screen onReady={reveal} />
        </View>
      )}
      {!ready && (
        <View
          className="flex-1 bg-white"
          style={{ paddingTop: insets.top }}
          onLayout={() => {
            setShellLaidOut(true);
          }}
        >
          {focused && <StatusBar style="dark" />}
          <View
            style={{ paddingLeft: insets.left, paddingRight: insets.right }}
          >
            <IncomePageHeader
              title="Settings"
              titleSize="base"
              onBack={() =>
                leave(() => {
                  if (router.canGoBack()) router.back();
                  else router.dismissTo("/(tabs)/home");
                })
              }
            />
          </View>
          <SettingsSkeleton />
          <HomeBottomNavigation
            activeTab="home"
            onHome={goHome}
            onAddExpense={() =>
              leave(() =>
                router.push({
                  pathname: "/add-transaction",
                  params: { initialType: "expense" },
                }),
              )
            }
          />
        </View>
      )}
    </View>
  );
}
