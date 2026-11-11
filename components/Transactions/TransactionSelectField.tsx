// Shared selector field for transaction forms; each form owns its selection logic.
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import IncomeActionGlyph from "@/components/Income/IncomeActionGlyph";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import type { ReactNode } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";

const styles = StyleSheet.create({
  editControl: {
    position: "absolute",
    right: 4,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});

interface TransactionSelectFieldProps {
  isEditing?: boolean;
  editIndicator?: "pencil" | "caret";
  label: string;
  value: string;
  placeholder: string;
  leadingIcon?: ReactNode;
  labelAccessory?: ReactNode;
  valueLines?: number;
  isDate?: boolean;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  errorMessage?: string;
}

export default function TransactionSelectField({
  isEditing = false,
  editIndicator = "pencil",
  label,
  value,
  placeholder,
  leadingIcon,
  labelAccessory,
  valueLines = 1,
  isDate = false,
  onPress,
  onLayout,
  errorMessage,
}: TransactionSelectFieldProps) {
  const largeTypography = isEditing;
  return (
    <>
      {/* Measure the animation wrapper, relative to the form content. */}
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={label}
        className={`min-h-[60px] flex-row items-center rounded border bg-inputField px-2 py-3 ${isEditing ? "pr-12" : ""} ${
          errorMessage
            ? "border-validationError"
            : "mb-3 border-inputFieldBorder"
        }`}
        onPress={onPress}
        onWrapperLayout={onLayout}
      >
        {({ pressed }) => (
          <>
            <View className="flex-1">
              <View className="mb-1 flex-row items-center gap-1">
                <Text
                  className={`${largeTypography ? "font-PlusJakartaSans-medium-500 text-[13px]" : "font-PlusJakartaSans-medium-500 text-[10px]"} ${
                    errorMessage ? "text-validationError" : "text-primaryGray"
                  }`}
                >
                  {label}
                </Text>
                {labelAccessory}
              </View>

              <View className="flex-row items-center gap-1">
                {leadingIcon}

                <Text
                  className={`flex-1 ${largeTypography ? "font-PlusJakartaSans-medium-500 text-[15px]" : "font-PlusJakartaSans-medium-500 text-sm"} ${
                    value || isDate ? "text-primaryBlack" : "text-primaryGray"
                  }`}
                  numberOfLines={valueLines}
                >
                  {value || placeholder}
                </Text>
              </View>
            </View>

            {isEditing ? (
              <View pointerEvents="none" style={styles.editControl}>
                {isDate ? (
                  <IncomeIcon
                    name="calendar-outline"
                    size={20}
                    className={
                      pressed ? "text-primaryGreen" : "text-primaryGray"
                    }
                  />
                ) : editIndicator === "caret" ? (
                  <IncomeIcon
                    name="caret-down"
                    size={14}
                    className={
                      pressed ? "text-primaryGreen" : "text-primaryGray"
                    }
                  />
                ) : (
                  <IncomeActionGlyph
                    name="field"
                    className={
                      pressed ? "text-primaryGreen" : "text-primaryGray"
                    }
                  />
                )}
              </View>
            ) : (
              <IncomeIcon
                name={isDate ? "calendar-outline" : "caret-down"}
                size={isDate ? 16 : 14}
                className={pressed ? "text-primaryGreen" : "text-primaryGray"}
              />
            )}
          </>
        )}
      </ScalePressable>

      <FieldError message={errorMessage} />
    </>
  );
}
