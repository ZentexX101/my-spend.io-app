// Reusable alert-delivery choice inside the existing transaction sheet.
// This selects local intent only: it never purchases a plan or schedules an alarm.
import EmailIcon from "@/assets/icons/transactions/alert-email.svg";
import CallIcon from "@/assets/icons/transactions/alert-call.svg";
import CrownIcon from "@/assets/icons/transactions/alert-pro-crown.svg";
import ScalePressable from "@/components/ui/ScalePressable";
import type { AlertDeliveryKind } from "@/types/Alert";
import { ScrollView, Text, View } from "react-native";

interface AlertMethodSelectionProps {
  selectedKind: AlertDeliveryKind | null;
  canUseCustomAlerts: boolean;
  onSelect: (kind: AlertDeliveryKind) => void;
  onUpgrade: () => void;
  embedded?: boolean;
}

export default function AlertMethodSelection({
  selectedKind,
  canUseCustomAlerts,
  onSelect,
  onUpgrade,
  embedded = false,
}: AlertMethodSelectionProps) {
  const content = (
    <>
      <Text
        accessibilityRole="header"
        className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
      >
        Alert Manager
      </Text>
      <View className={embedded ? "flex-row gap-2" : ""}>
        <ScalePressable
          wrapperStyle={embedded ? { flex: 1 } : undefined}
          accessibilityRole="radio"
          accessibilityState={{ checked: selectedKind === "email" }}
          accessibilityLabel="Use Email Alert, Default"
          onPress={() => onSelect("email")}
          className={`${embedded ? "bg-inputField" : "mb-2 bg-white"} min-h-[60px] flex-row items-center gap-2 rounded-md border px-2 py-3 web:cursor-pointer ${selectedKind === "email" ? "border-primaryGreen" : "border-inputFieldBorder"}`}
        >
          <EmailIcon />
          <View className="min-w-0 flex-1 gap-1">
            <Text
              className={`font-PlusJakartaSans-medium-500 ${embedded ? "text-xs" : "text-sm"} text-primaryBlack`}
            >
              Use Email Alert
            </Text>
            <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryGray">
              Default
            </Text>
          </View>
        </ScalePressable>
        <ScalePressable
          wrapperStyle={embedded ? { flex: 1 } : undefined}
          accessibilityRole="radio"
          accessibilityState={{ checked: selectedKind === "custom" }}
          accessibilityLabel={
            canUseCustomAlerts
              ? "Use Custom Alert, SMS and Call"
              : "Use Custom Alert, SMS and Call, upgrade required"
          }
          onPress={() =>
            canUseCustomAlerts ? onSelect("custom") : onUpgrade()
          }
          className={`${embedded ? "bg-inputField" : "bg-white"} min-h-[60px] flex-row items-center gap-2 rounded-md border px-2 py-3 web:cursor-pointer ${selectedKind === "custom" ? "border-primaryGreen" : "border-inputFieldBorder"}`}
        >
          <CallIcon />
          <View className="min-w-0 flex-1 gap-1">
            <Text
              className={`font-PlusJakartaSans-medium-500 ${embedded ? "text-xs" : "text-sm"} text-primaryBlack`}
            >
              Use Custom Alert
            </Text>
            <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryGray">
              SMS &amp; Call
            </Text>
          </View>
          {!canUseCustomAlerts && (
            <View className="flex-row items-center gap-1 rounded-full border border-primaryGreen bg-lightPrimaryGreen px-3 py-1">
              {/* Preserve the exported 10.2x8.1 artwork inside Figma's 12px slot. */}
              <View className="h-3 w-3 items-center justify-center">
                <CrownIcon />
              </View>
              <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryGreen">
                Get Pro
              </Text>
            </View>
          )}
        </ScalePressable>
      </View>
    </>
  );
  return embedded ? (
    <View>{content}</View>
  ) : (
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-5 pb-6"
      showsVerticalScrollIndicator={false}
    >
      {content}
    </ScrollView>
  );
}
