// Edit only the selected example record; real transaction sheets/providers are untouched.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { previewMoney } from "@/components/Assistant/RecordResponseCard";
import type { PreviewRecord } from "@/utils/assistantPreview";
import { useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function RecordPreviewModal({
  records,
  selectedId,
  edit,
  onClose,
  onSave,
}: {
  records: PreviewRecord[];
  selectedId: string;
  edit: boolean;
  onClose: () => void;
  onSave: (record: PreviewRecord) => void;
}) {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState(
    records.find((item) => item.id === selectedId) ?? records[0],
  );
  const [name, setName] = useState(selected.name);
  const [amount, setAmount] = useState(String(selected.amount));
  const [category, setCategory] = useState(selected.category);
  const [error, setError] = useState("");
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  return (
    <Modal
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1"
        style={{ paddingTop: insets.top }}
      >
        <View className="flex-1 justify-end">
          <Pressable
            accessibilityLabel="Close expense preview"
            onPress={close}
            className="absolute inset-0 bg-black/40"
          />
          <View
            accessibilityViewIsModal
            className="max-h-[90%] rounded-t-2xl bg-white"
            style={{ paddingBottom: insets.bottom }}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 20 }}
            >
              <Text
                accessibilityRole="header"
                className="mb-2 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
              >
                {edit ? "Edit expense preview" : "Expense preview"}
              </Text>
              <Text className="mb-4 text-xs leading-5 text-primaryGray">
                Local example only. Changes are not saved to your expense log.
              </Text>
              {records.length > 1 && (
                <View className="mb-4 flex-row flex-wrap gap-2">
                  {records.map((item) => (
                    <ScalePressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: selected.id === item.id }}
                      onPress={() => {
                        setSelected(item);
                        setName(item.name);
                        setAmount(String(item.amount));
                        setCategory(item.category);
                        setError("");
                      }}
                      className={`min-h-11 justify-center rounded border px-2 ${selected.id === item.id ? "border-primaryGreen bg-lightPrimaryGreen" : "border-inputFieldBorder"}`}
                    >
                      <Text className="text-xs text-primaryBlack">
                        {item.name}
                      </Text>
                    </ScalePressable>
                  ))}
                </View>
              )}
              {[
                { label: "Expense name", value: name, change: setName },
                { label: "Amount", value: amount, change: setAmount },
                { label: "Category", value: category, change: setCategory },
              ].map((field) => (
                <View key={field.label} className="mb-4 gap-2">
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    {field.label}
                  </Text>
                  {edit ? (
                    <TextInput
                      accessibilityLabel={field.label}
                      value={field.value}
                      onChangeText={(value) => {
                        field.change(value);
                        setError("");
                      }}
                      keyboardType={
                        field.label === "Amount" ? "decimal-pad" : "default"
                      }
                      maxLength={field.label === "Amount" ? 16 : 100}
                      className="min-h-12 rounded border border-inputFieldBorder bg-inputField px-3 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
                    />
                  ) : (
                    <Text className="font-PlusJakartaSans-Regular text-sm text-primaryBlack">
                      {field.label === "Amount"
                        ? previewMoney(selected.amount)
                        : field.value}
                    </Text>
                  )}
                </View>
              ))}
              {!!error && (
                <Text
                  accessibilityLiveRegion="polite"
                  className="mb-3 text-xs text-validationError"
                >
                  {error}
                </Text>
              )}
              {edit && (
                <CommonButton
                  buttonText="Apply to preview"
                  onPressFunc={() => {
                    const numeric = Number(amount);
                    if (
                      !name.trim() ||
                      !category.trim() ||
                      !/^\d+(\.\d{1,2})?$/.test(amount.trim()) ||
                      !Number.isFinite(numeric) ||
                      numeric <= 0
                    ) {
                      setError(
                        "Enter a name, category and positive amount with up to two decimals.",
                      );
                      return;
                    }
                    onSave({
                      ...selected,
                      name: name.trim(),
                      category: category.trim(),
                      amount: numeric,
                    });
                    close();
                  }}
                />
              )}
              <View className="mt-3">
                <CommonButton
                  variant="secondary"
                  buttonText={edit ? "Cancel" : "Close"}
                  onPressFunc={close}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
