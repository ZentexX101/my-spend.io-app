// Keeps the shared manager inside its existing Edit modal, avoiding a native-stack handoff.
import EditNotificationScreen from "@/components/Notification/EditNotificationScreen";
import type { NotificationSource } from "@/types/Notification";
import type { ReminderChange, ReminderSetup } from "@/utils/reminder";
import { usePreventRemove } from "@react-navigation/native";
import { useState } from "react";
import { Keyboard } from "react-native";

export function useEmbeddedAlertManager({
  source,
  title,
  alert,
  onSave,
}: {
  source: NotificationSource;
  title: string;
  alert: ReminderSetup;
  onSave: (change: ReminderChange) => void | Promise<void>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => {
    Keyboard.dismiss();
    setIsOpen(false);
  };
  // Native Back first returns to financial fields. Picker Back is handled by the form.
  usePreventRemove(isOpen, close);
  return {
    open: () => setIsOpen(true),
    screen: isOpen ? (
      <EditNotificationScreen
        title={title}
        source={source}
        original={alert}
        onSave={onSave}
        onClose={close}
      />
    ) : null,
  };
}
