// Edits a private Loan/reminder draft; Save replaces one existing session record.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import LoanDetailsForm from "@/components/Transactions/LoanDetailsForm";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useLoanFlow } from "@/hooks/useLoanFlow";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import type { LoanDraftChange, LoanEntry } from "@/types/Loan";
import {
  LOAN_ALERT_MESSAGE_TEMPLATES,
  PREVIEW_CAN_USE_CUSTOM_ALERTS,
} from "@/utils/constants/alert";
import { loanEntryToDraft } from "@/utils/loan";
import { usePreventRemove } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditLoanSheet({
  entry,
  onClose,
  initiallyEditAlerts = false,
}: {
  entry: LoanEntry;
  onClose: () => void;
  initiallyEditAlerts?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { updateLoan } = useLoanPreview();
  const { showAlert, showInfo } = useAlertDialog();
  const [draft, setDraft] = useState(() => loanEntryToDraft(entry));
  const flow = useLoanFlow(
    entry.alert,
    initiallyEditAlerts ? "alert-selection" : "details",
  );
  const closing = useRef(false);
  const saved = useRef(false);
  const change: LoanDraftChange = (field, value) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const unchangedCustom =
    entry.alert.kind === "custom" &&
    JSON.stringify(entry.alert.custom) ===
      JSON.stringify(flow.customAlerts.draft);

  usePreventRemove(flow.step !== "details", ({ data }) => {
    if (closing.current) navigation.dispatch(data.action);
    else {
      Keyboard.dismiss();
      flow.goBack();
    }
  });
  const close = () => {
    closing.current = true;
    Keyboard.dismiss();
    onClose();
  };
  const upgrade = () =>
    showInfo("Plan selection will be connected later.", "Get Pro");
  const selectAlert = (kind: "email" | "custom") => {
    Keyboard.dismiss();
    flow.setAlertKind(kind);
    if (kind === "custom") flow.setStep("alert-config");
  };
  const save = () => {
    if (saved.current) return;
    if (
      flow.alertKind === "custom" &&
      !unchangedCustom &&
      !flow.customAlerts.validate()
    ) {
      flow.setStep("alert-config");
      return;
    }
    try {
      saved.current = true;
      updateLoan(entry.id, {
        draft,
        alert: {
          kind: flow.alertKind,
          ...(flow.alertKind === "custom"
            ? { custom: flow.customAlerts.draft }
            : {}),
        },
      });
      close();
    } catch (error) {
      saved.current = false;
      showAlert({
        type: "error",
        title: "Unable to save Loan",
        message:
          error instanceof Error
            ? error.message
            : "Please retry. Your edits have been kept.",
      });
    }
  };
  const finishAlertStep = () => {
    Keyboard.dismiss();
    if (flow.step === "alert-selection" && flow.alertKind === "custom")
      flow.setStep("alert-config");
    else if (
      flow.step !== "alert-config" ||
      unchangedCustom ||
      flow.customAlerts.validate()
    )
      flow.setStep("details");
  };

  return (
    <View className="flex-1 bg-black/50">
      <Pressable
        className="absolute inset-0"
        accessibilityRole="button"
        accessibilityLabel="Discard Loan edits"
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
              {flow.step !== "details" && (
                <IncomeIconButton
                  appearance="plain"
                  icon="chevron-back"
                  label="Back in Loan editor"
                  onPress={() => {
                    Keyboard.dismiss();
                    flow.goBack();
                  }}
                />
              )}
              <Text
                accessibilityRole="header"
                className="flex-1 font-PlusJakartaSans-Bold-700 text-base text-primaryBlack"
              >
                Edit Your Loan
              </Text>
              <IncomeIconButton
                appearance="plain"
                icon="close"
                iconSize={20}
                label="Discard Loan edits"
                onPress={close}
              />
            </View>
            {flow.step === "details" ? (
              <LoanDetailsForm
                variant="edit"
                draft={draft}
                onChange={change}
                isActive
                onNext={save}
                submitLabel="Save Changes"
                originalNextPaymentDate={entry.nextPaymentDate}
              >
                <AlertMethodSelection
                  embedded
                  selectedKind={flow.alertKind}
                  canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
                  onUpgrade={upgrade}
                  onSelect={selectAlert}
                />
              </LoanDetailsForm>
            ) : (
              <>
                {flow.step === "alert-selection" ? (
                  <AlertMethodSelection
                    selectedKind={flow.alertKind}
                    canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
                    onUpgrade={upgrade}
                    onSelect={selectAlert}
                  />
                ) : (
                  <CustomAlertForm
                    controller={flow.customAlerts}
                    messageTemplates={LOAN_ALERT_MESSAGE_TEMPLATES}
                  />
                )}
                <View
                  className="bg-white px-5 pt-3"
                  style={{ paddingBottom: Math.max(insets.bottom, 24) }}
                >
                  <CommonButton
                    buttonText={flow.step === "alert-config" ? "Done" : "Next"}
                    onPressFunc={finishAlertStep}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
