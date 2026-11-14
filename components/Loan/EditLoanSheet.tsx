// Loan financial changes and reminder updates have independent save boundaries.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertManagerField from "@/components/Transactions/AlertManagerField";
import { useEmbeddedAlertManager } from "@/hooks/useEmbeddedAlertManager";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import LoanDetailsForm from "@/components/Transactions/LoanDetailsForm";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import type { LoanDraftChange, LoanEntry } from "@/types/Loan";
import { loanEntryToDraft } from "@/utils/loan";

export default function EditLoanSheet({
  entry,
  onClose,
}: {
  entry: LoanEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { updateLoan, changeReminder } = useLoanPreview();
  const { showError } = useAlertDialog();
  const [draft, setDraft] = useState(() => loanEntryToDraft(entry));
  const saved = useRef(false);
  const alertManager = useEmbeddedAlertManager({
    source: "loan",
    title: entry.loanName,
    alert: entry.alert,
    onSave: (change) => changeReminder(entry.id, change),
  });
  const change: LoanDraftChange = (field, value) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  const save = () => {
    if (saved.current) return;
    try {
      saved.current = true;
      updateLoan(entry.id, { draft, alert: entry.alert }, true);
      close();
    } catch (error) {
      saved.current = false;
      showError(
        error instanceof Error
          ? error.message
          : "Please retry. Your edits have been kept.",
        "Unable to save Loan",
      );
    }
  };
  if (alertManager.screen) return alertManager.screen;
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
            <LoanDetailsForm
              variant="edit"
              draft={draft}
              onChange={change}
              isActive
              onNext={save}
              submitLabel="Save Changes"
              originalNextPaymentDate={entry.nextPaymentDate}
            >
              <AlertManagerField onOpen={alertManager.open} />
            </LoanDetailsForm>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
