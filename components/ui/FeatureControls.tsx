// Small reusable fields, selection and modal surfaces for local planning features.
import {
  Keyboard,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReactNode } from "react";
import { useState } from "react";
import { FeatureScroll } from "@/components/ui/FeaturePage";
import ScalePressable from "@/components/ui/ScalePressable";
import CommonButton from "@/components/CommonButton";
import { Ionicons } from "@expo/vector-icons";

export function FeatureField({
  label,
  appearance,
  ...props
}: TextInputProps & { label: string; appearance?: "planning" }) {
  return (
    <View className="gap-2">
      <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
        {label}
      </Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        className={`min-h-12 border border-inputFieldBorder px-3 py-3 font-PlusJakartaSans-Regular text-sm text-primaryBlack ${appearance === "planning" ? "rounded-xl bg-white" : "rounded bg-inputField"}`}
      />
    </View>
  );
}
export function FeatureChoice({
  label,
  value,
  options,
  onChange,
  appearance,
}: {
  label: string;
  value: string;
  options: { id: string; name: string }[];
  onChange: (value: string) => void;
  appearance?: "planning";
}) {
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-2">
      <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
        {label}
      </Text>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${options.find((row) => row.id === value)?.name ?? "Choose"}`}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        className={`min-h-12 justify-center border border-inputFieldBorder px-3 ${appearance === "planning" ? "rounded-xl bg-white" : "rounded bg-inputField"}`}
      >
        {appearance === "planning" ? (
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 font-PlusJakartaSans-Regular text-sm">
              {options.find((row) => row.id === value)?.name ?? "Choose"}
            </Text>
            <Ionicons name="caret-down" size={14} color="#545454" />
          </View>
        ) : (
          <Text className="font-PlusJakartaSans-Regular text-sm">
            {options.find((row) => row.id === value)?.name ?? "Choose"} ⌄
          </Text>
        )}
      </ScalePressable>
      {open && (
        <FeatureModal
          appearance={appearance}
          title={label}
          onClose={() => setOpen(false)}
        >
          {options.map((row) => (
            <ScalePressable
              key={row.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: row.id === value }}
              onPress={() => {
                onChange(row.id);
                setOpen(false);
              }}
              className={`min-h-11 justify-center rounded px-3 ${row.id === value ? "bg-lightPrimaryGreen" : "bg-white"}`}
            >
              <Text className="font-PlusJakartaSans-Regular text-sm">
                {row.name}
              </Text>
            </ScalePressable>
          ))}
        </FeatureModal>
      )}
    </View>
  );
}
export function FeatureModal({
  title,
  onClose,
  children,
  appearance,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  appearance?: "planning";
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={{
          flex: 1,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
        }}
      >
        <Pressable
          accessibilityLabel="Close dialog"
          onPress={onClose}
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#00000055",
          }}
        />
        <View
          className={`mx-4 my-auto max-h-[85%] overflow-hidden bg-white ${appearance === "planning" ? "rounded-3xl" : "rounded-2xl"}`}
          style={{ height: "75%", flexShrink: 1 }}
        >
          <View className="flex-row items-center justify-between gap-3 border-b border-inputFieldBorder p-4">
            <Text
              accessibilityRole="header"
              className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
            >
              {title}
            </Text>
            <CommonButton
              variant="secondary"
              size="compact"
              buttonText="Close"
              onPressFunc={onClose}
            />
          </View>
          <FeatureScroll>{children}</FeatureScroll>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function ProgressBar({ percent }: { percent: number }) {
  return (
    <View className="h-2 overflow-hidden rounded-full bg-inputField">
      <View
        className={
          percent >= 100 ? "h-2 bg-validationError" : "h-2 bg-primaryGreen"
        }
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </View>
  );
}
