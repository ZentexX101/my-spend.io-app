// Explicit fixture selector prevents arbitrary user text from masquerading as AI output.
import ScalePressable from "@/components/ui/ScalePressable";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
export type ExampleKind =
  | "single"
  | "grouped"
  | "multiple"
  | "report"
  | "taxonomy"
  | "error"
  | "empty-report"
  | "empty-review"
  | "loading";
const EXAMPLES: { kind: ExampleKind; label: string }[] = [
  { kind: "empty-report", label: "Empty report" },
  { kind: "empty-review", label: "Empty record review" },
  { kind: "single", label: "Single expense details" },
  { kind: "grouped", label: "Grouped review · Single / Multiple / Segment" },
  { kind: "multiple", label: "Multiple candidates · Single / Multiple" },
  { kind: "report", label: "Expense list / report" },
  { kind: "taxonomy", label: "Choose or propose a category" },
  { kind: "error", label: "Error / retry presentation" },
  { kind: "loading", label: "Pending response presentation" },
];
export default function PreviewExamples({
  onClose,
  onSelect,
}: {
  onClose: () => void;
  onSelect: (kind: ExampleKind) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        className="flex-1 justify-center px-5"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close examples"
          className="absolute inset-0 bg-black/40"
        />
        <View
          accessibilityViewIsModal
          className="max-h-[85%] rounded-xl bg-white p-4"
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text className="mb-2 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
              Design examples
            </Text>
            <Text className="mb-3 text-xs text-primaryGray">
              Sample records only. No AI request or financial save.
            </Text>
            {EXAMPLES.map((item) => (
              <ScalePressable
                key={item.kind}
                accessibilityRole="button"
                onPress={() => {
                  onSelect(item.kind);
                  onClose();
                }}
                className="min-h-12 justify-center border-b border-inputFieldBorder py-3"
              >
                <Text className="font-PlusJakartaSans-Regular text-sm text-primaryBlack">
                  {item.label}
                </Text>
              </ScalePressable>
            ))}
            <ScalePressable
              accessibilityRole="button"
              onPress={onClose}
              className="min-h-11 items-center justify-center"
            >
              <Text className="text-sm text-primaryGreen">Close</Text>
            </ScalePressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
