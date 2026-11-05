// Figma-sized destructive content inside the existing global AlertDialog modal.
import DeleteIcon from "@/assets/icons/income/income-delete-confirm.svg";
import CommonButton from "@/components/CommonButton";
import { Text, View } from "react-native";

interface DestructiveDialogContentProps {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DestructiveDialogContent({
  title,
  message,
  confirmText,
  cancelText,
  loading,
  onConfirm,
  onCancel,
}: DestructiveDialogContentProps) {
  return (
    <View className="gap-4 p-3">
      <View className="gap-3">
        <View className="h-6 w-6 items-center justify-center rounded-md bg-destructiveLight">
          <DeleteIcon />
        </View>
        <Text
          accessibilityRole="header"
          className="font-PlusJakartaSans-medium-500 text-xs leading-[18px] text-primaryBlack"
        >
          {title}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
          {message}
        </Text>
      </View>
      <View className="flex-row justify-end gap-3">
        <View className="min-w-[76px]">
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText={cancelText}
            condition={loading}
            onPressFunc={onCancel}
          />
        </View>
        <View className="min-w-[72px]">
          <CommonButton
            size="compact"
            variant="destructive"
            buttonText={confirmText}
            condition={loading}
            showLoadingIndicator
            onPressFunc={onConfirm}
          />
        </View>
      </View>
    </View>
  );
}
