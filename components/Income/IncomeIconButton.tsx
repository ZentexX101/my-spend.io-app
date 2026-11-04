// Provides token-styled icons and accessible actions for Income screens.
import { Ionicons } from "@expo/vector-icons";
import { cssInterop } from "nativewind";
import type { ComponentProps } from "react";
import { Pressable, View } from "react-native";

// Converts Tailwind text colours into the icon's native colour prop.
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
  tone?: "default" | "green" | "solid";
}

export default function IncomeIconButton({
  icon,
  label,
  onPress,
  tone = "default",
}: IncomeIconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center"
    >
      <View
        className={`h-6 w-6 items-center justify-center rounded ${
          tone === "solid"
            ? "bg-primaryGreen"
            : tone === "green"
              ? "bg-lightPrimaryGreen"
              : "border border-inputFieldBorder bg-white"
        }`}
      >
        <IncomeIcon
          name={icon}
          size={17}
          className={
            tone === "solid"
              ? "text-white"
              : tone === "green"
                ? "text-primaryGreen"
                : "text-primaryGray"
          }
        />
      </View>
    </Pressable>
  );
}
