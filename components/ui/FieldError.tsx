// Displays a consistent, accessible inline validation message.
import { Text } from "react-native";

interface FieldErrorProps {
  message?: string;
}

export default function FieldError({ message }: FieldErrorProps) {
  if (!message) return null;

  return (
    <Text
      accessibilityLiveRegion="polite"
      className="mb-3 mt-1 font-PlusJakartaSans-Regular text-xs text-validationError"
    >
      {message}
    </Text>
  );
}
