// Edits a private Product draft; only Save updates the session record.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import AlertMethodSelection from "@/components/Transactions/AlertMethodSelection";
import CustomAlertForm from "@/components/Transactions/CustomAlertForm";
import ProductDetailsForm from "@/components/Transactions/ProductDetailsForm";
import ProductDocumentsForm from "@/components/Transactions/ProductDocumentsForm";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useProductFlow } from "@/hooks/useProductFlow";
import { useProductPreview } from "@/hooks/useProductPreview";
import type { ProductDraftChange, ProductEntry } from "@/types/Product";
import {
  PREVIEW_CAN_USE_CUSTOM_ALERTS,
  PRODUCT_ALERT_MESSAGE_TEMPLATES,
} from "@/utils/constants/alert";
import { productEntryToDraft } from "@/utils/product";
import {
  isProductCardMethod,
  validateProductDraft,
} from "@/utils/validators/productValidator";
import { usePreventRemove } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditProductSheet({
  entry,
  onClose,
}: {
  entry: ProductEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { updateProduct } = useProductPreview();
  const { showAlert, showInfo } = useAlertDialog();
  const [draft, setDraft] = useState(() => productEntryToDraft(entry));
  const [errors, setErrors] = useState<ReturnType<typeof validateProductDraft>>(
    {},
  );
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [editingAlerts, setEditingAlerts] = useState(false);
  const saved = useRef(false);
  const closing = useRef(false);

  const changeField: ProductDraftChange = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const flow = useProductFlow(changeField, entry);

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
    if (saved.current || flow.picking !== null) return;
    const nextErrors = validateProductDraft(draft, {
      allowExpiredWarranty: true,
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setEditingAlerts(false);
      setValidationAttempt((current) => current + 1);
      return;
    }
    const custom = {
      ...flow.customAlerts.draft,
      cardLastDigits: isProductCardMethod(draft.paymentMethod)
        ? draft.cardLastDigits
        : flow.customAlerts.draft.cardLastDigits,
    };
    const unchanged =
      entry.alert.kind === "custom" &&
      JSON.stringify(custom) === JSON.stringify(entry.alert.custom);
    if (
      flow.alertKind === "custom" &&
      !unchanged &&
      !flow.customAlerts.validate()
    ) {
      setEditingAlerts(true);
      return;
    }
    try {
      saved.current = true;
      updateProduct(entry.id, {
        draft,
        documents: flow.documents,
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
        title: "Unable to save Product",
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
        accessibilityLabel="Discard Product edits and close"
        onPress={close}
      />
      <KeyboardAvoidingView
        behavior="height"
        pointerEvents="box-none"
        style={{ flex: 1, minHeight: 0 }}
      >
        <View
          pointerEvents="box-none"
          style={{
            flex: 1,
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
              {editingAlerts && (
                <IncomeIconButton
                  appearance="plain"
                  icon="chevron-back"
                  label="Back to Product details"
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
            {editingAlerts ? (
              <CustomAlertForm
                controller={flow.customAlerts}
                showCardField={false}
                messageTemplates={PRODUCT_ALERT_MESSAGE_TEMPLATES}
              />
            ) : (
              <ProductDetailsForm
                variant="edit"
                draft={draft}
                errors={errors}
                validationAttempt={validationAttempt}
                onChange={changeField}
              >
                <AlertMethodSelection
                  embedded
                  selectedKind={flow.alertKind}
                  canUseCustomAlerts={PREVIEW_CAN_USE_CUSTOM_ALERTS}
                  onUpgrade={() =>
                    showInfo(
                      "Custom SMS/Call alerts require an eligible plan. Plan selection will be connected later.",
                      "Get Pro",
                    )
                  }
                  onSelect={(kind) => {
                    Keyboard.dismiss();
                    flow.setAlertKind(kind);
                    if (kind === "custom") {
                      if (isProductCardMethod(draft.paymentMethod))
                        flow.customAlerts.updateCard(draft.cardLastDigits);
                      setEditingAlerts(true);
                    }
                  }}
                />
                <ProductDocumentsForm flow={flow} variant="edit" />
              </ProductDetailsForm>
            )}
            <View
              className="bg-white px-4 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 24) }}
            >
              <CommonButton
                size="compact"
                buttonText={editingAlerts ? "Done" : "Save Changes"}
                disabledCondition1={flow.picking !== null}
                onPressFunc={
                  editingAlerts
                    ? () => {
                        const unchanged =
                          entry.alert.kind === "custom" &&
                          JSON.stringify(flow.customAlerts.draft) ===
                            JSON.stringify(entry.alert.custom);
                        if (unchanged || flow.customAlerts.validate()) {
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
