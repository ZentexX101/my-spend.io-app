// Edits a private Subscription draft; only Save updates the existing session record.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import SubscriptionDetailsForm from "@/components/Transactions/SubscriptionDetailsForm";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useSubscriptionFlow } from "@/hooks/useSubscriptionFlow";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import type {
  SubscriptionDraftChange,
  SubscriptionEntry,
  SubscriptionFormErrors,
} from "@/types/Subscription";
import { subscriptionEntryToDraft } from "@/utils/subscription";
import { validateSubscriptionDraft } from "@/utils/validators/subscriptionValidator";
import {
  PREVIEW_CAN_USE_CUSTOM_ALERTS,
  SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES,
} from "@/utils/constants/alert";
import { toDateOnly } from "@/utils/date";
import { usePreventRemove } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditSubscriptionSheet({
  entry,
  onClose,
}: {
  entry: SubscriptionEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { updateSubscription } = useSubscriptionPreview();
  const { showAlert, showInfo } = useAlertDialog();
  const [draft, setDraft] = useState(() => subscriptionEntryToDraft(entry));
  const [errors, setErrors] = useState<SubscriptionFormErrors>({});
  const [attempt, setAttempt] = useState(0);
  const [editingAlerts, setEditingAlerts] = useState(false);
  const saved = useRef(false);
  const closing = useRef(false);
  const flow = useSubscriptionFlow(entry.alert);
  const change: SubscriptionDraftChange = (field, value) => {
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "paymentMethod" && value !== "Credit Card"
        ? { cardLastDigits: "" }
        : {}),
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "cardLastDigits") flow.customAlerts.updateCard(String(value));
    if (field === "paymentMethod" && value !== "Credit Card")
      flow.customAlerts.updateCard("");
  };
  const custom = {
    ...flow.customAlerts.draft,
    cardLastDigits:
      draft.paymentMethod === "Credit Card" ? draft.cardLastDigits : "",
  };
  const unchangedCustom =
    entry.alert.kind === "custom" &&
    JSON.stringify(custom) === JSON.stringify(entry.alert.custom);
  usePreventRemove(editingAlerts, ({ data }) => {
    if (closing.current) navigation.dispatch(data.action);
    else {
      Keyboard.dismiss();
      setEditingAlerts(false);
    }
  });
  const close = () => {
    closing.current = true;
    Keyboard.dismiss();
    onClose();
  };
  const save = () => {
    if (saved.current) return;
    const next = validateSubscriptionDraft(draft, toDateOnly(new Date()), {
      allowPastBilling: draft.nextBillingDate === entry.nextBillingDate,
    });
    setErrors(next);
    if (Object.keys(next).length) {
      setEditingAlerts(false);
      setAttempt((value) => value + 1);
      return;
    }
    if (
      flow.alertKind === "custom" &&
      !unchangedCustom &&
      !flow.customAlerts.validate()
    ) {
      setEditingAlerts(true);
      return;
    }
    try {
      saved.current = true;
      updateSubscription(entry.id, {
        draft,
        alert: {
          kind: flow.alertKind,
          ...(flow.alertKind === "custom" ? { custom } : {}),
        },
      });
      close();
    } catch (error) {
      saved.current = false;
      showAlert({
        type: "error",
        title: "Unable to save Subscription",
        message:
          error instanceof Error
            ? error.message
            : "Please retry. Your edits have been kept.",
      });
    }
  };
  return (
    <View className="flex-1 bg-black/50">
      <Pressable
        className="absolute inset-0"
        accessibilityRole="button"
        accessibilityLabel="Discard Subscription edits"
        onPress={close}
      />
      <KeyboardAvoidingView
        behavior="height"
        className="flex-1"
        pointerEvents="box-none"
      >
        <View
          className="flex-1"
          style={{
            minHeight: 0,
            paddingTop: insets.top + 16,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          }}
          pointerEvents="box-none"
        >
          <View
            className="flex-1 overflow-hidden rounded-t-xl border border-inputFieldBorder bg-white"
            style={{ minHeight: 0 }}
          >
            <View className="min-h-[72px] flex-row items-center justify-between px-4 py-2">
              {editingAlerts && (
                <IncomeIconButton
                  appearance="plain"
                  icon="chevron-back"
                  label="Back to Subscription details"
                  onPress={() => {
                    Keyboard.dismiss();
                    setEditingAlerts(false);
                  }}
                />
              )}
              <Text
                accessibilityRole="header"
                className="flex-1 font-PlusJakartaSans-Bold-700 text-base text-primaryBlack"
              >
                Edit Subscription
              </Text>
              <IncomeIconButton
                appearance="plain"
                icon="close"
                iconSize={20}
                label="Discard Subscription edits"
                onPress={close}
              />
            </View>
            {editingAlerts ? (
              <CustomAlertForm
                controller={flow.customAlerts}
                showCardField={false}
                messageTemplates={SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES}
              />
            ) : (
              <SubscriptionDetailsForm
                variant="edit"
                draft={draft}
                onChange={change}
                errors={errors}
                validationAttempt={attempt}
                isActive
              >
                <AlertMethodSelection
                  embedded
                  selectedKind={flow.alertKind}
                  canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
                  onUpgrade={() =>
                    showInfo(
                      "Plan selection will be connected later.",
                      "Get Pro",
                    )
                  }
                  onSelect={(kind) => {
                    Keyboard.dismiss();
                    flow.setAlertKind(kind);
                    if (kind === "custom") {
                      flow.customAlerts.updateCard(
                        draft.paymentMethod === "Credit Card"
                          ? draft.cardLastDigits
                          : "",
                      );
                      setEditingAlerts(true);
                    }
                  }}
                />
              </SubscriptionDetailsForm>
            )}
            <View
              className="bg-white px-4 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 24) }}
            >
              <CommonButton
                size="compact"
                buttonText={editingAlerts ? "Done" : "Save Changes"}
                onPressFunc={
                  editingAlerts
                    ? () => {
                        if (unchangedCustom || flow.customAlerts.validate()) {
                          Keyboard.dismiss();
                          setEditingAlerts(false);
                        }
                      }
                    : save
                }
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
