// Settings checkpoint 1: account summary, menu, legal links and logout.
// Unimplemented destinations use the shared informational dialog.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import UserAvatar from "@/components/Profile/UserAvatar";
import SettingsGlyph, {
  type SettingsGlyphName,
} from "@/components/Settings/SettingsGlyph";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  useIsFocused,
  useNavigation,
  type ParamListBase,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type SettingIcon = Exclude<SettingsGlyphName, "chevron" | "accountCrown">;

function SettingsRow({
  icon,
  label,
  onPress,
  disabled,
  chevron = true,
}: {
  icon: SettingIcon;
  label: string;
  onPress: () => void;
  disabled: boolean;
  chevron?: boolean;
}) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-14 justify-center border-b border-inputFieldBorder web:cursor-pointer ${
        disabled ? "opacity-50" : ""
      }`}
    >
      {({ pressed }) => {
        const iconClassName = pressed
          ? "text-primaryGreen"
          : "text-primaryBlack";

        return (
          <View className="flex-row items-center gap-4 py-3">
            <View className="w-5 items-center">
              <SettingsGlyph name={icon} className={iconClassName} />
            </View>

            <Text
              className={`min-w-0 flex-1 font-PlusJakartaSans-Regular text-sm ${
                pressed ? "text-primaryGreen" : "text-primaryBlack"
              }`}
            >
              {label}
            </Text>

            {chevron && (
              <SettingsGlyph name="chevron" className={iconClassName} />
            )}
          </View>
        );
      }}
    </ScalePressable>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <View className="mt-2 min-h-12 justify-center rounded bg-inputField px-2 py-3">
      <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
        {title}
      </Text>
    </View>
  );
}

const PLAN_LABELS: Record<string, string> = {
  trial: "Trial Account",
  readonly: "Read Only Account",
  tierone: "Basic Plan",
  tiertwo: "Standard Plan",
  tierthree: "Pro Plan",
};

export default function SettingsScreen({ onReady }: { onReady?: () => void }) {
  const router = useRouter();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { showInfo, showError, showConfirm } = useAlertDialog();

  const openingRef = useRef(false);
  const logoutPendingRef = useRef(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const scrollOffset = useSharedValue(0);
  const reportedReadyRef = useRef(false);

  // Only hand off the shell after both viewport and content have native sizes.
  useEffect(() => {
    if (
      !onReady ||
      reportedReadyRef.current ||
      viewportHeight <= 0 ||
      contentHeight <= 0
    )
      return;
    const frame = requestAnimationFrame(() => {
      reportedReadyRef.current = true;
      onReady();
    });
    return () => cancelAnimationFrame(frame);
  }, [onReady, viewportHeight, contentHeight]);

  // Allow navigation again when returning to Settings and refresh plan dates.
  useFocusEffect(
    useCallback(() => {
      openingRef.current = false;

      setNow(Date.now());
    }, []),
  );

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollOffset.value = event.contentOffset.y;
  });
  // Prevent rapid taps from opening the same destination multiple times.
  const navigate = (action: () => void) => {
    if (openingRef.current || logoutPendingRef.current) return;
    openingRef.current = true;
    action();
  };
  // Reveal the existing Home screen directly when Settings was opened from Home.
  const handleHome = () => {
    if (openingRef.current || logoutPendingRef.current) return;
    navigate(() => {
      const state = navigation.getState();
      const previousRoute = state ? state.routes[state.index - 1] : undefined;

      if (previousRoute?.name === "(tabs)" && navigation.canGoBack()) {
        navigation.goBack();
        return;
      }

      // Preserve Home navigation when Settings has a different entry path.
      router.dismissTo("/(tabs)/home");
    });
  };

  const showUpcoming = (feature: string) => {
    if (logoutPendingRef.current) return;

    showInfo(`${feature} will be added in its next checkpoint.`, feature);
  };
  // Reuse the existing auth logout flow to clear the stored login session.
  // The immediate ref guard prevents overlapping logout requests.
  const handleLogout = async () => {
    if (logoutPendingRef.current || openingRef.current) return;

    logoutPendingRef.current = true;
    setLoggingOut(true);

    try {
      await signOut();
      router.replace("/sign-in");
    } catch {
      logoutPendingRef.current = false;
      setLoggingOut(false);
      showError("Please try logging out again.", "Unable to log out");
    }
  };

  const confirmLogout = () => {
    if (logoutPendingRef.current || openingRef.current) return;

    showConfirm(
      "Are you sure you want to log out?",
      () => {
        void handleLogout();
      },
      "Log Out",
    );
  };

  const displayName =
    [user?.firstName?.trim(), user?.lastName?.trim()]
      .filter(Boolean)
      .join(" ") ||
    user?.email ||
    "Your account";

  const planKey = user?.subscriptionType?.trim().toLowerCase() || "";
  const accountLabel = PLAN_LABELS[planKey] || "Account";
  const isPro = planKey === "tierthree";
  // Derive the countdown/progress only from available account dates.
  // Do not display the Figma sample's hardcoded five-day countdown.
  const expiry = Date.parse(user?.currentSubscriptionStates?.expiryDate ?? "");
  const start = Date.parse(user?.currentSubscriptionStates?.startDate ?? "");
  const hasExpiry = Number.isFinite(expiry);
  const daysLeft = hasExpiry
    ? Math.max(0, Math.ceil((expiry - now) / 86400000))
    : null;

  const remaining =
    hasExpiry && Number.isFinite(start) && expiry > start
      ? Math.max(0, Math.min(1, (expiry - now) / (expiry - start)))
      : null;

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      {focused && <StatusBar style="dark" />}

      <View style={{ paddingLeft: insets.left, paddingRight: insets.right }}>
        <IncomePageHeader
          title="Settings"
          titleSize="base"
          onBack={() =>
            navigate(() => {
              if (router.canGoBack()) router.back();
              else router.dismissTo("/(tabs)/home");
            })
          }
        />
      </View>

      <View
        className="flex-1"
        onLayout={(event) => {
          setViewportHeight(event.nativeEvent.layout.height);
        }}
      >
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(_, height) => {
            setContentHeight(height);
          }}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!loggingOut}
          contentContainerStyle={{
            paddingTop: 20,
            paddingLeft: 16 + insets.left,
            paddingRight: 16 + insets.right,
            paddingBottom: 112 + insets.bottom,
          }}
        >
          <View className="mb-2 gap-3 rounded-lg border border-inputFieldBorder p-2">
            <View className="flex-row items-center gap-3">
              <UserAvatar user={user} />

              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                  {displayName}
                </Text>

                <View className="flex-row items-center gap-1">
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                    {accountLabel}
                  </Text>
                  {/* Keep the existing crown artwork inside its 12px Figma slot. */}
                  <View className="h-3 w-3 items-center justify-center">
                    <SettingsGlyph name="accountCrown" color="#888888" />
                  </View>
                </View>
              </View>
            </View>

            <View className="gap-2 rounded border border-inputFieldBorder bg-inputField p-2">
              {isPro ? (
                <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                  Current plan: Pro
                </Text>
              ) : (
                <ScalePressable
                  disabled={loggingOut}
                  accessibilityRole="button"
                  accessibilityLabel="Upgrade to Pro"
                  onPress={() => showUpcoming("Subscription Plan")}
                  className="min-h-11 justify-center"
                >
                  {({ pressed }) => (
                    <View className="flex-row items-center gap-1">
                      <Text
                        className={`font-PlusJakartaSans-medium-500 text-xs ${
                          pressed ? "text-primaryGreen" : "text-primaryBlack"
                        }`}
                      >
                        Upgrade to
                      </Text>
                      <View className="rounded-full bg-primaryGreen px-2 py-0.5">
                        <Text className="font-PlusJakartaSans-medium-500 text-[9px] text-white">
                          Pro
                        </Text>
                      </View>
                    </View>
                  )}
                </ScalePressable>
              )}

              <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryBlack">
                {daysLeft === null
                  ? "Plan dates are unavailable."
                  : daysLeft === 0
                    ? "Plan period has ended."
                    : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left!`}
              </Text>

              {remaining !== null && (
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel="Plan time remaining"
                  accessibilityValue={{
                    min: 0,
                    max: 100,
                    now: Math.round(remaining * 100),
                  }}
                  className="h-1.5 overflow-hidden rounded-full bg-inputFieldBorder"
                >
                  <View
                    className="h-full rounded-full bg-primaryGreen"
                    style={{ width: `${remaining * 100}%` }}
                  />
                </View>
              )}
            </View>
          </View>

          <SectionHeading title="Account" />

          <SettingsRow
            icon="profile"
            label="My Profile"
            disabled={loggingOut}
            onPress={() => navigate(() => router.push("/my-profile"))}
          />
          {/* Display is deferred; keep it out of the menu for now. */}
          <SettingsRow
            icon="security"
            label="Security"
            disabled={loggingOut}
            onPress={() => navigate(() => router.push("/security"))}
          />

          <SectionHeading title="Billing" />

          <SettingsRow
            icon="plan"
            label="Subscription Plan"
            disabled={loggingOut}
            onPress={() => showUpcoming("Subscription Plan")}
          />

          <SectionHeading title="Miscellaneous" />

          <SettingsRow
            icon="terms"
            label="Terms of Use"
            chevron={false}
            disabled={loggingOut}
            onPress={() => navigate(() => router.push("/terms-conditions"))}
          />
          <SettingsRow
            icon="privacy"
            label="Privacy Policy"
            chevron={false}
            disabled={loggingOut}
            onPress={() => navigate(() => router.push("/privacy-policy"))}
          />
          <SettingsRow
            icon="logout"
            label={loggingOut ? "Logging out..." : "Log Out"}
            chevron={false}
            disabled={loggingOut}
            onPress={confirmLogout}
          />
        </Animated.ScrollView>

        <ScrollIndicator
          scrollOffset={0}
          animatedScrollOffset={scrollOffset}
          viewportHeight={viewportHeight}
          contentHeight={contentHeight}
          proportional
          trackStyle={{ right: insets.right + 3 }}
        />
      </View>

      <HomeBottomNavigation
        activeTab="home"
        onHome={handleHome}
        onAddExpense={() =>
          navigate(() =>
            router.push({
              pathname: "/add-transaction",
              params: { initialType: "expense" },
            }),
          )
        }
      />
    </View>
  );
}
