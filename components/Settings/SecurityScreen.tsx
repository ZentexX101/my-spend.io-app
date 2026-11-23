// Figma Security layout; profile/password/deletion actions follow verified APIs.
import EditIcon from "@/assets/icons/income/income-edit-field.svg";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ScalePressable from "@/components/ui/ScalePressable";
import DeleteAccountModal from "@/components/Settings/DeleteAccountModal";
import { useAuth } from "@/providers/AuthContexProvider";
import { useIsFocused } from "@react-navigation/native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SecurityScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();

  const { user } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const leaving = useRef(false);
  const navigationFrame = useRef<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      return () => {
        if (navigationFrame.current !== null)
          cancelAnimationFrame(navigationFrame.current);
        navigationFrame.current = null;
        leaving.current = false;
      };
    }, []),
  );
  const navigate = (action: () => void) => {
    if (!focused || leaving.current) return;
    leaving.current = true;
    try {
      action();
    } finally {
      // Suppress same-frame taps without locking Back after an ignored navigation.
      navigationFrame.current = requestAnimationFrame(() => {
        navigationFrame.current = null;
        leaving.current = false;
      });
    }
  };
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      {focused && <StatusBar style="dark" />}
      <View style={{ paddingLeft: insets.left, paddingRight: insets.right }}>
        <IncomePageHeader
          notifications={!deleteOpen}
          title="Security"
          titleSize="base"
          onBack={() =>
            navigate(() => {
              if (router.canGoBack()) router.back();
              else router.replace("/settings");
            })
          }
        />
      </View>
      <View
        className="flex-1"
        style={{ marginLeft: insets.left, marginRight: insets.right }}
      >
        <View className="gap-4 px-5 py-4">
          {["Change Password", "Phone Number", "Delete Account"].map(
            (label) => (
              <ScalePressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() =>
                  label === "Delete Account"
                    ? setDeleteOpen(true)
                    : label === "Change Password"
                      ? navigate(() => router.push("/forgot-password"))
                      : navigate(() =>
                          router.push({
                            pathname: "/my-profile",
                            params: { edit: "personal" },
                          }),
                        )
                }
                className="min-h-12 flex-row items-center justify-between rounded-lg border border-inputFieldBorder bg-white px-3 py-2"
              >
                {({ pressed }) => (
                  <>
                    <Text
                      className={`flex-1 font-PlusJakartaSans-Regular text-xs ${pressed ? "text-primaryGreen" : "text-primaryGray"}`}
                    >
                      {label}
                    </Text>
                    {label !== "Delete Account" && (
                      <View className="rounded bg-subtleSurface p-1">
                        <EditIcon color={pressed ? "#00A46B" : "#545454"} />
                      </View>
                    )}
                  </>
                )}
              </ScalePressable>
            ),
          )}
        </View>
        {!ready && (
          <View
            pointerEvents="auto"
            accessibilityRole="progressbar"
            accessibilityLabel="Preparing Security"
            style={StyleSheet.absoluteFillObject}
            className="gap-4 bg-white px-5 py-4"
          >
            {[0, 1, 2].map((key) => (
              <View key={key} className="h-12 rounded-lg bg-inputField" />
            ))}
          </View>
        )}
      </View>
      <HomeBottomNavigation
        onHome={() => navigate(() => router.dismissTo("/(tabs)/home"))}
        onAddExpense={() => navigate(() => router.push("/add-transaction"))}
      />
      {deleteOpen && (
        <DeleteAccountModal
          email={user?.email}
          onClose={() => setDeleteOpen(false)}
        />
      )}
    </View>
  );
}
