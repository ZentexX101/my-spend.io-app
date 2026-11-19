import { useAlertDialog } from "@/hooks/useAlertDialog";
import { getErrorMessage } from "@/utils/errrorHandler";
// Edits an existing Income in a responsive sheet; saving is memory-only for now.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import IncomeDetailsForm from "@/components/Transactions/IncomeDetailsForm";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useKeyboardOverlap } from "@/hooks/useKeyboardOverlap";
import type { IncomeEntry } from "@/types/Income";
import type { IncomeDraft, IncomeFormErrors } from "@/types/Transaction";
import { incomeEntryToDraft } from "@/utils/income";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";
import { useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditIncomeSheet({
  entry,
  onClose,
}: {
  entry: IncomeEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { containerRef, overlap, measureOverlap } = useKeyboardOverlap();
  const { showError }=useAlertDialog();
  const [saving,setSaving]=useState(false);
  const { updateIncome } = useIncomePreview();
  const [availableHeight, setAvailableHeight] = useState(0);
  const [draft, setDraft] = useState(() => incomeEntryToDraft(entry));
  const [errors, setErrors] = useState<IncomeFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);
  const savedRef = useRef(false);
  const sheetHeight = Math.max(
    0,
    Math.min(
      window.height - Math.max(insets.top + 16, window.height * 0.09),
      (availableHeight || window.height) - insets.top - 8,
    ),
  );
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  const changeField = (field: keyof IncomeDraft, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field === "amount" || field === "date" || field === "source") {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  };
  const save = async () => {
    if (savedRef.current) return;
    const nextErrors = validateIncomeDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setValidationAttempt((attempt) => attempt + 1);
      return;
    }
    savedRef.current = true;
    setSaving(true);
    try { await updateIncome(entry.id, draft); close(); } catch(error) { savedRef.current=false;showError(getErrorMessage(error)); } finally { setSaving(false); }
  };
  return (
    <View
      ref={containerRef}
      collapsable={false}
      className="flex-1 bg-black/50"
      onLayout={measureOverlap}
      style={{ paddingBottom: overlap }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Discard income edits and close"
        onPress={close}
        className="absolute inset-0"
      />
      <View
        className="flex-1 justify-end"
        pointerEvents="box-none"
        onLayout={(event) =>
          setAvailableHeight(event.nativeEvent.layout.height)
        }
      >
        <View
          className="self-center overflow-hidden rounded-t-xl border border-inputFieldBorder bg-white"
          style={{ width: window.width - 2, height: sheetHeight }}
        >
          <View className="min-h-[72px] flex-row items-center justify-between px-4 py-2">
            <Text
              accessibilityRole="header"
              className="font-PlusJakartaSans-Bold-700 text-base text-primaryBlack"
            >
              Edit Income
            </Text>
            <IncomeIconButton
              appearance="plain"
              iconSize={20}
              icon="close"
              label="Discard income edits"
              onPress={close}
            />
          </View>
          <IncomeDetailsForm
            variant="edit"
            draft={draft}
            errors={errors}
            validationAttempt={validationAttempt}
            onChange={changeField}
          />
          <View
            className="bg-white px-4 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 24) }}
          >
            <CommonButton
              size="compact"
              condition={saving}
              showLoadingIndicator
              buttonText="Save Changes"
              onPressFunc={save}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
