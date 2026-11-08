// Figma-style template dropdown, composed from the shared bounded option picker.
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  ALERT_MESSAGE_PICKER_HEIGHT,
  EXPENSE_ALERT_MESSAGE_TEMPLATES,
} from "@/utils/constants/alert";
import { Text, type LayoutRectangle } from "react-native";

interface AlertMessagePickerProps {
  anchor: LayoutRectangle;
  viewportHeight: number;
  value: string;
  onSelect: (message: string) => void;
  onCustom: () => void;
  onClose: () => void;
  templates?: { id: string; name: string }[];
}

export default function AlertMessagePicker({
  anchor,
  viewportHeight,
  value,
  onSelect,
  onCustom,
  onClose,
  templates = EXPENSE_ALERT_MESSAGE_TEMPLATES,
}: AlertMessagePickerProps) {
  return (
    <GroupedOptionPicker
      label="Short Text templates"
      anchor={anchor}
      viewportHeight={viewportHeight}
      maxHeight={ALERT_MESSAGE_PICKER_HEIGHT}
      placement="below"
      selectedName={value}
      sections={[{ key: "templates", title: "", data: templates }]}
      onSelect={(item) => onSelect(item.name)}
      onClose={onClose}
      footer={
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Add Custom Text"
          onPress={onCustom}
          className="mt-1 min-h-11 justify-center rounded-md px-2 hover:bg-lightPrimaryGreen web:cursor-pointer"
        >
          <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryBlack">
            Add Custom Text
          </Text>
        </ScalePressable>
      }
    />
  );
}
