// Opens the shared manager in-place; keyboard settling keeps the Edit modal visible.
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import { Keyboard, Text, View } from "react-native";
import { useState } from "react";

export default function AlertManagerField({
  onOpen,
  requiresPaymentSave = false,
}: {
  onOpen: () => void;
  requiresPaymentSave?: boolean;
}) {
  const [height, setHeight] = useState(0);
  const { schedule } = useLayoutSettledCallback(onOpen, height);
  return (
    <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {requiresPaymentSave ? (
        <Text className="mb-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
          Save the Credit Card payment method first, then reopen Edit to manage
          alerts.
        </Text>
      ) : (
        <TransactionSelectField
          isEditing
          label="Alert Manager"
          value="Manage alerts"
          placeholder="Manage alerts"
          onPress={() => {
            if (Keyboard.isVisible()) {
              Keyboard.dismiss();
              schedule(undefined);
            } else onOpen();
          }}
        />
      )}
    </View>
  );
}
