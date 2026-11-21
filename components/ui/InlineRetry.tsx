// Compact region-level failure feedback without hiding successful sibling content.
import ScalePressable from "./ScalePressable";
import { Text } from "react-native";

export default function InlineRetry({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={`${message} Tap to retry`}
      onPress={onRetry}
      className="min-h-11 justify-center"
    >
      <Text className="text-xs text-validationError">
        {message} Tap to retry.
      </Text>
    </ScalePressable>
  );
}
