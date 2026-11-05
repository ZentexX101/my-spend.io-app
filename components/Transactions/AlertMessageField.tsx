// Switches between the shared template selector and a controlled custom message.
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import type { Ref } from "react";
import { Text, TextInput, View } from "react-native";

interface AlertMessageFieldProps {
  value: string;
  isCustom: boolean;
  inputRef: Ref<TextInput>;
  autoFocus: boolean;
  maxInputHeight: number;
  errorMessage?: string;
  onChange: (value: string) => void;
  onTemplates: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onContentSizeChange: () => void;
}

export default function AlertMessageField({
  value,
  isCustom,
  inputRef,
  autoFocus,
  maxInputHeight,
  errorMessage,
  onChange,
  onTemplates,
  onFocus,
  onBlur,
  onContentSizeChange,
}: AlertMessageFieldProps) {
  if (!isCustom)
    return (
      <TransactionSelectField
        label="Short Text"
        value={value}
        valueLines={2}
        placeholder="Choose a message"
        errorMessage={errorMessage}
        onPress={onTemplates}
      />
    );
  return (
    <>
      <View
        className={`min-h-[80px] rounded border bg-inputField px-2 py-3 ${errorMessage ? "border-validationError" : "mb-3 border-inputFieldBorder"}`}
      >
        <Text
          className={`mb-1 font-PlusJakartaSans-medium-500 text-[10px] ${errorMessage ? "text-validationError" : "text-primaryGray"}`}
        >
          Short Text
        </Text>
        <TextInput
          ref={inputRef}
          accessibilityLabel="Custom alert message"
          accessibilityHint={errorMessage}
          autoFocus={autoFocus}
          value={value}
          onChangeText={onChange}
          multiline
          scrollEnabled
          textAlignVertical="top"
          placeholder="Write your custom message..."
          className="min-h-[40px] p-0 font-PlusJakartaSans-medium-500 text-sm text-primaryBlack placeholder:text-primaryGray"
          style={{ maxHeight: maxInputHeight }}
          onFocus={onFocus}
          onBlur={onBlur}
          onContentSizeChange={onContentSizeChange}
        />
        <ScalePressable
          accessibilityRole="button"
          onPress={onTemplates}
          className="mt-1 min-h-11 justify-center web:cursor-pointer"
        >
          <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen underline">
            Use templates
          </Text>
        </ScalePressable>
      </View>
      <FieldError message={errorMessage} />
    </>
  );
}
