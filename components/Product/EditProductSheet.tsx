// Financial edits stay private; the shared manager saves reminders independently.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertManagerField from "@/components/Transactions/AlertManagerField";
import { useEmbeddedAlertManager } from "@/hooks/useEmbeddedAlertManager";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ProductDetailsForm from "@/components/Transactions/ProductDetailsForm";
import ProductDocumentsForm from "@/components/Transactions/ProductDocumentsForm";
import { useProductFlow } from "@/hooks/useProductFlow";
import { useProductPreview } from "@/hooks/useProductPreview";
import type { ProductDraftChange, ProductEntry } from "@/types/Product";
import { productEntryToDraft } from "@/utils/product";
import { validateProductDraft } from "@/utils/validators/productValidator";
import { getErrorMessage } from "@/utils/errrorHandler";
import { usePreventRemove } from "@react-navigation/native";

export default function EditProductSheet({
  entry,
  onClose,
}: {
  entry: ProductEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { updateProduct, changeReminder } = useProductPreview();
  const { showError } = useAlertDialog();
  const [draft, setDraft] = useState(() => productEntryToDraft(entry));
  const [errors, setErrors] = useState<ReturnType<typeof validateProductDraft>>(
    {},
  );
  const [validationAttempt, setValidationAttempt] = useState(0);
  const saved = useRef(false);
  const [saving, setSaving] = useState(false);
  usePreventRemove(saving, () => {});
  const alertManager = useEmbeddedAlertManager({
    source: "product",
    title: entry.name,
    alert: entry.alert,
    onSave: (change) => changeReminder(entry.id, change),
  });
  const changeField: ProductDraftChange = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const flow = useProductFlow(changeField, entry);
  const close = () => {
    if (saved.current) return;
    Keyboard.dismiss();
    onClose();
  };
  const save = async () => {
    if (saved.current || flow.picking !== null) return;
    const next = validateProductDraft(draft, { allowExpiredWarranty: true });
    setErrors(next);
    if (Object.keys(next).length) {
      setValidationAttempt((value) => value + 1);
      return;
    }
    try {
      saved.current = true;
      setSaving(true);
      // The sheet stays mounted while its shared manager updates the provider.
      await updateProduct(
        entry.id,
        { draft, documents: flow.documents, alert: entry.alert },
        true,
      );
      saved.current = false;
      close();
    } catch (error) {
      setSaving(false);
      saved.current = false;
      showError(
        getErrorMessage(error, "Please retry. Your edits have been kept."),
        "Unable to save Product",
      );
    }
  };
  if (alertManager.screen) return alertManager.screen;
  return (
    <View className="flex-1 bg-black/50">
      <Pressable
        className="absolute inset-0"
        accessibilityRole="button"
        accessibilityLabel="Discard Product edits"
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
                Edit Your Product
              </Text>
              <IncomeIconButton
                appearance="plain"
                icon="close"
                iconSize={20}
                label="Discard Product edits"
                onPress={close}
              />
            </View>
            <ProductDetailsForm
              variant="edit"
              draft={draft}
              errors={errors}
              validationAttempt={validationAttempt}
              onChange={changeField}
            >
              <AlertManagerField onOpen={alertManager.open} />
              <ProductDocumentsForm flow={flow} variant="edit" />
            </ProductDetailsForm>
            <View
              className="bg-white px-4 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 24) }}
            >
              <CommonButton
                size="compact"
                buttonText={saving ? "Saving..." : "Save Changes"}
                disabledCondition1={saving || flow.picking !== null}
                onPressFunc={save}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
