// Shared channel badges keep transaction titles aligned and reflect reminder-only edits.
import { getReminderChannels, type ReminderSetup } from "@/utils/reminder";
import { Text, View } from "react-native";

export default function AlertChannelBadges({
  alert,
}: {
  alert?: ReminderSetup;
}) {
  return (
    <>
      {getReminderChannels(alert).map((channel) => (
        <View
          key={channel}
          className={`rounded-full px-1.5 py-0.5 ${channel === "Call" ? "bg-alertCallBackground" : channel === "SMS" ? "bg-alertSmsBackground" : "bg-lightPrimaryGreen"}`}
        >
          <Text
            className={`font-PlusJakartaSans-Regular text-[8px] ${channel === "Call" ? "text-alertCallText" : channel === "SMS" ? "text-alertSmsText" : "text-primaryGreen"}`}
          >
            {channel}
          </Text>
        </View>
      ))}
    </>
  );
}
