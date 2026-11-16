// Profile local-edit preview with mutually exclusive sections and measured readiness.
import EditIcon from "@/assets/icons/income/income-edit-field.svg";
import CrownIcon from "@/assets/icons/transactions/alert-pro-crown.svg";
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import UserAvatar from "@/components/Profile/UserAvatar";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import { useAuth } from "@/providers/AuthContexProvider";
import { COUNTRIES } from "@/utils/constants/country";
import { useIsFocused } from "@react-navigation/native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ProfileOptionModal from "./ProfileOptionModal";

const ProfileScrollView = Animated.createAnimatedComponent(
  KeyboardAwareScrollView,
);

type Section = "personal" | "address";
type Picker = "country" | "currency";

type Values = {
  firstName: string;
  lastName: string;
  phone: string;
  country: string;
  currency: string;
};

const PLAN_LABELS: Record<string, string> = {
  trial: "Trial Account",
  readonly: "Read Only Account",
  tierone: "Basic Plan",
  tiertwo: "Standard Plan",
  tierthree: "Pro Plan",
};

const COUNTRY_OPTIONS = COUNTRIES.map((country) => ({
  value: country.value,
  label: country.label,
}));

const CURRENCY_OPTIONS = [
  ...new Set(COUNTRIES.map((country) => country.currencyCode)),
]
  .sort()
  .map((code) => ({ value: code, label: code }));

function ProfileField({
  label,
  value,
  editing = false,
  onChange,
  phone = false,
}: {
  label: string;
  value: string;
  editing?: boolean;
  onChange?: (value: string) => void;
  phone?: boolean;
}) {
  return (
    <View className="gap-1.5 border-b border-inputFieldBorder py-3">
      <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
        {label}
      </Text>

      {editing ? (
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          keyboardType={phone ? "phone-pad" : "default"}
          autoCapitalize={phone ? "none" : "words"}
          maxLength={phone ? 32 : 80}
          placeholder={phone ? "+880… (optional)" : label}
          placeholderTextColor="#545454"
          className="min-h-11 rounded border border-inputFieldBorder bg-inputField px-2 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
        />
      ) : (
        <Text
          selectable
          className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack"
        >
          {value || "Not provided"}
        </Text>
      )}
    </View>
  );
}

function SectionHeading({
  title,
  editing,
  onEdit,
}: {
  title: string;
  editing: boolean;
  onEdit: () => void;
}) {
  return (
    <View className="mt-4 min-h-12 flex-row items-center justify-between rounded bg-inputField pl-3">
      <Text
        accessibilityRole="header"
        className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack"
      >
        {title}
      </Text>

      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${title}`}
        accessibilityState={{ expanded: editing }}
        onPress={onEdit}
        className="h-11 w-11 items-center justify-center web:cursor-pointer"
      >
        {({ pressed }) => (
          <EditIcon
            accessible={false}
            color={pressed || editing ? "#00A46B" : "#212121"}
          />
        )}
      </ScalePressable>
    </View>
  );
}

export default function ProfileScreen({ onReady }: { onReady?: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();

  // Saved values belong only to this mounted Profile preview.
  const [saved, setSaved] = useState<Values>(() => ({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    phone: user?.phone ?? "",
    country: user?.country ?? "",
    currency: user?.currency ?? "",
  }));
  const [draft, setDraft] = useState(saved);
  const [section, setSection] = useState<Section | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [error, setError] = useState("");
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const offset = useSharedValue(0);
  const openingRef = useRef(false);
  const readyReportedRef = useRef(false);

  // Reuse the existing settling hook only when a keyboard must close first.
  const { schedule: schedulePicker, cancel: cancelPendingPicker } =
    useLayoutSettledCallback<Picker>(setPicker, viewportHeight);

  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });

  useEffect(() => {
    if (
      !focused ||
      !onReady ||
      readyReportedRef.current ||
      viewportHeight <= 0 ||
      contentHeight <= 0
    ) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      readyReportedRef.current = true;
      onReady();
    });

    return () => cancelAnimationFrame(frame);
  }, [focused, onReady, viewportHeight, contentHeight]);

  const cancelEdit = useCallback(() => {
    cancelPendingPicker();
    Keyboard.dismiss();
    setDraft({ ...saved });
    setPicker(null);
    setSection(null);
    setError("");
  }, [cancelPendingPicker, saved]);

  // Reset navigation protection only when this screen receives focus.
  useFocusEffect(
    useCallback(() => {
      openingRef.current = false;
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (!section) return false;
          cancelEdit();
          return true;
        },
      );

      return () => {
        subscription.remove();
        cancelPendingPicker();
      };
    }, [section, cancelEdit, cancelPendingPicker]),
  );

  const beginEdit = (next: Section) => {
    if (section === next) return;

    // Switching sections discards the previous draft without saving it.
    cancelPendingPicker();
    Keyboard.dismiss();
    setPicker(null);
    setDraft({ ...saved });
    setError("");
    setSection(next);
  };

  const change = (key: keyof Values, value: string) => {
    setError("");
    setDraft((previous) => ({ ...previous, [key]: value }));
  };

  const openPicker = (next: Picker) => {
    cancelPendingPicker();

    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      schedulePicker(next);
    } else {
      setPicker(next);
    }
  };

  const navigate = (action: () => void) => {
    if (openingRef.current) return;
    openingRef.current = true;
    cancelEdit();
    action();
  };

  const save = () => {
    if (!section) return;

    if (section === "personal" && !draft.firstName.trim()) {
      setError("Enter your first name.");
      return;
    }

    const phone = draft.phone.trim();

    if (
      section === "personal" &&
      phone &&
      !/^\+[1-9]\d{6,14}$/.test(phone.replace(/[\s()-]/g, ""))
    ) {
      setError(
        "Use a full phone number with + and country code, or leave it empty.",
      );
      return;
    }

    if (section === "address" && (!draft.country || !draft.currency)) {
      setError("Choose a country and currency.");
      return;
    }

    setSaved((previous) =>
      section === "address"
        ? {
            ...previous,
            country: draft.country,
            currency: draft.currency,
          }
        : {
            ...previous,
            firstName: draft.firstName.trim(),
            lastName: draft.lastName.trim(),
            phone,
          },
    );

    cancelEdit();

    showInfo(
      "Changes apply to this Profile preview only. They reset when this page is closed; your account has not been updated.",
      "Preview updated",
    );
  };

  const actions = (owner: Section) =>
    section === owner ? (
      <View className="gap-2 py-3">
        <FieldError message={error} />
        <CommonButton
          size="compact"
          buttonText="Save preview"
          onPressFunc={save}
        />
        <CommonButton
          size="compact"
          variant="secondary"
          buttonText="Cancel"
          onPressFunc={cancelEdit}
        />
      </View>
    ) : null;

  const name =
    [saved.firstName, saved.lastName].filter(Boolean).join(" ") ||
    user?.email ||
    "Your account";

  const personalEditing = section === "personal";

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      {focused && <StatusBar style="dark" />}

      <View style={{ paddingLeft: insets.left, paddingRight: insets.right }}>
        <IncomePageHeader
          title="My Profile"
          titleSize="base"
          onBack={() => {
            if (section) {
              cancelEdit();
            } else {
              navigate(() => {
                if (router.canGoBack()) router.back();
                else router.replace("/settings");
              });
            }
          }}
        />
      </View>

      <View
        className="flex-1"
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
      >
        <ProfileScrollView
          bottomOffset={24}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onContentSizeChange={(_, height) => setContentHeight(height)}
          contentContainerStyle={{
            paddingTop: 20,
            paddingLeft: 16 + insets.left,
            paddingRight: 16 + insets.right,
            paddingBottom: 40,
          }}
        >
          <View className="rounded-lg border border-inputFieldBorder px-3 py-4">
            <View className="flex-row items-center gap-2.5">
              <UserAvatar
                user={
                  user
                    ? {
                        ...user,
                        firstName: saved.firstName,
                        lastName: saved.lastName,
                      }
                    : null
                }
              />

              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                  {name}
                </Text>

                <View className="flex-row items-center gap-1">
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                    {PLAN_LABELS[user?.subscriptionType?.toLowerCase() ?? ""] ??
                      "Account"}
                  </Text>

                  <View className="h-3 w-3 items-center justify-center">
                    <CrownIcon color="#888888" />
                  </View>
                </View>
              </View>

              {/* Account-card editing is temporarily hidden. */}
            </View>
          </View>

          <SectionHeading
            title="Personal Information"
            editing={personalEditing}
            onEdit={() => beginEdit("personal")}
          />

          <ProfileField
            label="First Name"
            value={personalEditing ? draft.firstName : saved.firstName}
            editing={personalEditing}
            onChange={(value) => change("firstName", value)}
          />
          <ProfileField
            label="Last Name"
            value={personalEditing ? draft.lastName : saved.lastName}
            editing={personalEditing}
            onChange={(value) => change("lastName", value)}
          />
          <ProfileField label="Email Address" value={user?.email ?? ""} />
          <ProfileField
            label="Phone Number"
            value={personalEditing ? draft.phone : saved.phone}
            editing={personalEditing}
            phone
            onChange={(value) => change("phone", value)}
          />

          {actions("personal")}

          <SectionHeading
            title="Address"
            editing={section === "address"}
            onEdit={() => beginEdit("address")}
          />

          {(["country", "currency"] as const).map((key) =>
            section === "address" ? (
              <ScalePressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={`Choose ${key}`}
                onPress={() => openPicker(key)}
                className="min-h-16 justify-center gap-1.5 border-b border-inputFieldBorder py-3"
              >
                {({ pressed }) => (
                  <>
                    <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
                      {key === "country" ? "Country" : "Currency"}
                    </Text>
                    <Text
                      className={`font-PlusJakartaSans-medium-500 text-sm ${
                        pressed ? "text-primaryGreen" : "text-primaryBlack"
                      }`}
                    >
                      {draft[key] || "Choose an option"}
                    </Text>
                  </>
                )}
              </ScalePressable>
            ) : (
              <ProfileField
                key={key}
                label={key === "country" ? "Country" : "Currency"}
                value={saved[key]}
              />
            ),
          )}

          {actions("address")}

          <Text className="mt-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
            Local edit preview — account changes will be connected in the API
            checkpoint.
          </Text>
        </ProfileScrollView>

        <ScrollIndicator
          scrollOffset={0}
          animatedScrollOffset={offset}
          proportional
          viewportHeight={viewportHeight}
          contentHeight={contentHeight}
          trackStyle={{ right: insets.right + 3 }}
        />
      </View>

      <HomeBottomNavigation
        activeTab="home"
        onHome={() => navigate(() => router.dismissTo("/(tabs)/home"))}
        onAddExpense={() =>
          navigate(() =>
            router.push({
              pathname: "/add-transaction",
              params: { initialType: "expense" },
            }),
          )
        }
      />

      {picker && (
        <ProfileOptionModal
          title={picker === "country" ? "Choose country" : "Choose currency"}
          options={picker === "country" ? COUNTRY_OPTIONS : CURRENCY_OPTIONS}
          selectedValue={draft[picker]}
          onClose={() => setPicker(null)}
          onSelect={(value) => {
            change(picker, value);
            setPicker(null);
          }}
        />
      )}
    </View>
  );
}
