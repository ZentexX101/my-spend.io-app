// ID-only route resolves the latest parent; no financial draft is serialized in URLs.
import CommonButton from "@/components/CommonButton";
import EditNotificationScreen from "@/components/Notification/EditNotificationScreen";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { useNotificationPreview } from "@/hooks/useNotificationPreview";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditNotificationRoute() {
  const params = useLocalSearchParams<{
    source?: string;
    parentId?: string;
    rowId?: string;
  }>();
  const { owners, changeReminder } = useNotificationPreview();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const owner = owners.find(
    (item) => item.source === params.source && item.id === params.parentId,
  );
  const rowExists =
    !params.rowId ||
    (owner?.alert.kind === "custom" &&
      owner.alert.custom?.rows.some((row) => row.id === params.rowId));
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/notification");
  if (!owner || !rowExists)
    return (
      <View
        className="flex-1 justify-center gap-4 bg-white px-5"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <TransactionEmptyState message="This item or reminder is no longer available." />
        <CommonButton buttonText="Go Back" onPressFunc={close} />
      </View>
    );
  return (
    <EditNotificationScreen
      key={`${owner.source}:${owner.id}:${params.rowId ?? "manager"}`}
      title={owner.title}
      source={owner.source}
      original={owner.alert}
      rowId={params.rowId}
      onSave={(change) => changeReminder(owner.source, owner.id, change)}
      onClose={close}
    />
  );
}
