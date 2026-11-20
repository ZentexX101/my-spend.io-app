import { usePreventRemove } from "@react-navigation/native";
import { getErrorMessage } from "@/utils/errrorHandler";
// Subscription financial edits never replace reminders saved through the shared manager.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertManagerField from "@/components/Transactions/AlertManagerField";
import { useEmbeddedAlertManager } from "@/hooks/useEmbeddedAlertManager";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/AuthContexProvider";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import SubscriptionDetailsForm from "@/components/Transactions/SubscriptionDetailsForm";
import { useSubscriptionPreview } from "@/hooks/useSubscriptionPreview";
import type {
  SubscriptionDraftChange,
  SubscriptionEntry,
  SubscriptionFormErrors,
} from "@/types/Subscription";
import { subscriptionEntryToDraft } from "@/utils/subscription";
import { validateSubscriptionDraft } from "@/utils/validators/subscriptionValidator";
import { toDateOnly } from "@/utils/date";

export default function EditSubscriptionSheet({
  entry,
  onClose,
}: {
  entry: SubscriptionEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const active = () => mounted.current && owner.current === account;
  const { updateSubscription, changeReminder } = useSubscriptionPreview();
  const { showError } = useAlertDialog();
  const [draft, setDraft] = useState(() => subscriptionEntryToDraft(entry));
  const [errors, setErrors] = useState<SubscriptionFormErrors>({});
  const [attempt, setAttempt] = useState(0);
  const saved = useRef(false);
  const [saving, setSaving] = useState(false);
  usePreventRemove(saving, () => {});
  const [completed, setCompleted] = useState(false);
  // Navigate after the pending guard is released by this commit, not inside the stale saving render.
  useEffect(() => {
    if (completed) onClose();
  }, [completed, onClose]);
  const alertManager = useEmbeddedAlertManager({
    source: "subscription",
    title: entry.serviceName,
    alert: entry.alert,
    onSave: (change) => changeReminder(entry.id, change),
  });
  const change: SubscriptionDraftChange = (field, value) => {
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "paymentMethod" && value !== "Credit Card"
        ? { cardLastDigits: "" }
        : {}),
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const close = () => {
    if (saved.current) return;
    Keyboard.dismiss();
    onClose();
  };
  const save = async () => {
    if (saved.current) return;
    const next = validateSubscriptionDraft(draft, toDateOnly(new Date()), {
      allowPastBilling: draft.nextBillingDate === entry.nextBillingDate,
      existingCycle: entry.billingFrequency,
      existingEndDate: entry.endDate,
    });
    setErrors(next);
    if (Object.keys(next).length) {
      setAttempt((value) => value + 1);
      return;
    }
    try {
      saved.current = true;
      setSaving(true);
      await updateSubscription(entry.id, { draft, alert: entry.alert }, true);
      if (!active()) return;
      setSaving(false);
      setCompleted(true);
    } catch (error) {
      if (!active()) return;
      saved.current = false;
      setSaving(false);
      showError(
        getErrorMessage(error, "Please retry. Your edits have been kept."),
        "Unable to save Subscription",
      );
    }
  };
  if (alertManager.screen) return alertManager.screen;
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
          pointerEvents="box-none"
          style={{
            minHeight: 0,
            paddingTop: insets.top + 16,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          }}
        >
          <View
            className="flex-1 overflow-hidden rounded-t-xl border border-inputFieldBorder bg-white"
            style={{ minHeight: 0 }}
          >
            <View className="min-h-[72px] flex-row items-center justify-between px-4 py-2">
              <Text
                accessibilityRole="header"
                className="flex-1 font-PlusJakartaSans-Bold-700 text-base text-primaryBlack"
              >
                Edit Your Subscription
              </Text>
              <IncomeIconButton
                appearance="plain"
                icon="close"
                iconSize={20}
                label="Discard Subscription edits"
                onPress={close}
              />
            </View>
            <SubscriptionDetailsForm
              variant="edit"
              draft={draft}
              onChange={change}
              errors={errors}
              validationAttempt={attempt}
              isActive
            >
              <AlertManagerField onOpen={alertManager.open} />
            </SubscriptionDetailsForm>
            <View
              className="bg-white px-4 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 24) }}
            >
              <CommonButton
                size="compact"
                buttonText={saving ? "Saving..." : "Save Changes"}
                disabledCondition1={saving}
                onPressFunc={save}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
