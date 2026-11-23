// Shared safe-content header for Income list/detail pages.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import NotificationBell from "@/components/Notification/NotificationBell";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

export default function IncomePageHeader({
  title,
  onBack,
  onOptions,
  titleSize = "sm",
  notifications = false,
  rightAccessory,
}: {
  title: string;
  onBack: () => void;
  onOptions?: () => void;
  titleSize?: "sm" | "base";
  notifications?: boolean;
  rightAccessory?: ReactNode;
}) {
  return (
    <View className="min-h-14 flex-row items-center border-b border-inputFieldBorder bg-white px-2">
      <IncomeIconButton
        appearance="plain"
        iconSize={20}
        icon="chevron-back"
        label={`Back from ${title}`}
        onPress={onBack}
      />
      <Text
        accessibilityRole="header"
        className={`flex-1 font-PlusJakartaSans-SemiBold text-primaryBlack ${titleSize === "base" ? "text-base" : "text-sm"}`}
      >
        {title}
      </Text>
      {onOptions && (
        <IncomeIconButton
          appearance="plain"
          iconSize={20}
          icon="ellipsis-horizontal"
          label={`${title} options`}
          onPress={onOptions}
        />
      )}
      {rightAccessory}
      {notifications && <NotificationBell />}
    </View>
  );
}
