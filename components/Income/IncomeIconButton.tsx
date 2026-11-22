// Provides Income icon actions with the same press animation as Home cards.
import Ionicons from "@expo/vector-icons/Ionicons";
import { cssInterop } from "nativewind";
import type { ComponentProps } from "react";
import { View } from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";

// Maps Tailwind text colours to the icon's native colour prop.
export const IncomeIcon = cssInterop(Ionicons, {
  className: {
    target: "style",
    nativeStyleToProp: {
      color: true,
    },
  },
});

interface IncomeIconButtonProps {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  tone?: "default" | "green" | "solid" | "danger";
  appearance?: "framed" | "plain";
  iconSize?: number;
}

export default function IncomeIconButton({
  icon,
  label,
  onPress,
  tone = "default",
  appearance = "framed",
  iconSize = 20,
}: IncomeIconButtonProps) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-md web:cursor-pointer"
    >
      {({ pressed }) => (
        <View
          pointerEvents="none"
          className={`h-11 w-11 items-center justify-center rounded ${
            appearance === "plain"
              ? ""
              : tone === "solid"
                ? "bg-primaryGreen"
                : tone === "green"
                  ? "bg-lightPrimaryGreen"
                  : "border border-inputFieldBorder bg-white"
          }`}
        >
          <IncomeIcon
            name={icon}
            size={iconSize}
            className={
              tone === "solid"
                ? "text-white"
                : tone === "green" || pressed
                  ? "text-primaryGreen"
                  : tone === "danger"
                    ? "text-validationError"
                    : "text-primaryGray"
            }
          />
        </View>
      )}
    </ScalePressable>
  );
}
