import LoadingPulse from "@/components/ui/LoadingPulse";
// Profile route shell: show placeholders while the actual page prepares underneath.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import { useAuth } from "@/providers/AuthContexProvider";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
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

type PreparedProfile = ComponentType<{ onReady?: () => void }>;

function ProfileSkeleton() {
  const insets = useSafeAreaInsets();

  return (
    <LoadingPulse
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing My Profile"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      className="flex-1 overflow-hidden pt-5"
      style={{
        paddingLeft: 16 + insets.left,
        paddingRight: 16 + insets.right,
      }}
    >
      <View className="flex-row items-center gap-2.5 rounded-lg border border-inputFieldBorder px-3 py-4">
        <View className="h-11 w-11 rounded-full bg-inputField" />
        <View className="gap-2">
          <View className="h-4 w-32 rounded bg-inputField" />
          <View className="h-3 w-20 rounded bg-inputField" />
        </View>
      </View>

      {[4, 2].map((rows, section) => (
        <View key={section}>
          <View className="mt-4 h-12 rounded bg-inputField" />

          {Array.from({ length: rows }, (_, row) => (
            <View
              key={row}
              className="min-h-16 justify-center gap-2 border-b border-inputFieldBorder py-3"
            >
              <View className="h-3 w-20 rounded bg-inputField" />
              <View className="h-4 w-36 rounded bg-inputField" />
            </View>
          ))}
        </View>
      ))}
    </LoadingPulse>
  );
}

function ProfileEntry() {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();

  const [shellLaidOut, setShellLaidOut] = useState(false);
  const [Screen, setScreen] = useState<PreparedProfile | null>(null);
  const [ready, setReady] = useState(false);
  const leavingRef = useRef(false);

  useEffect(() => {
    if (!focused) return;
    leavingRef.current = false;

    if (!shellLaidOut || Screen) return;

    let active = true;

    // Give the lightweight shell native layout before preparing Profile.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!active || leavingRef.current) return;

        // Bundled module: no network request or additional package.
        const module =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require("@/components/Profile/ProfileScreen") as typeof import("@/components/Profile/ProfileScreen");

        setScreen(() => module.default);
      });
    });

    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [focused, shellLaidOut, Screen]);

  const reveal = useCallback(() => {
    if (focused && !leavingRef.current) setReady(true);
  }, [focused]);

  const leave = (action: () => void) => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    action();
  };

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
          onLayout={() => setShellLaidOut(true)}
        >
          {focused && <StatusBar style="dark" />}

          <View
            style={{
              paddingLeft: insets.left,
              paddingRight: insets.right,
            }}
          >
            <IncomePageHeader
              title="My Profile"
              titleSize="base"
              onBack={() =>
                leave(() => {
                  if (router.canGoBack()) router.back();
                  else router.replace("/settings");
                })
              }
            />
          </View>

          <ProfileSkeleton />

          <HomeBottomNavigation
            onHome={() => leave(() => router.dismissTo("/(tabs)/home"))}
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

export default function ProfileRoute() {
  const { user } = useAuth();

  return <ProfileEntry key={user?._id ?? "guest"} />;
}
