// Conversation-level category clarification; never creates a real catalog entry.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";

export default function TaxonomyResponse({
  selected,
  onChoose,
}: {
  selected?: string;
  onChoose: (name: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  return (
    <View className="mt-3 w-full gap-3 rounded-lg border border-inputFieldBorder bg-subtleSurface p-3">
      <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
        Choose an expense category
      </Text>
      <Text className="text-xs leading-5 text-primaryGray">
        Local clarification preview. No catalog entry will be created.
      </Text>
      {!!selected && (
        <Text
          accessibilityLiveRegion="polite"
          className="text-xs text-primaryGreen"
        >
          Preview selection: {selected}
        </Text>
      )}
      <View className="flex-row flex-wrap gap-2">
        {EXPENSE_CATEGORY_OPTIONS.slice(0, showAll ? undefined : 4).map(
          (option) => (
            <ScalePressable
              key={option.name}
              accessibilityRole="button"
              accessibilityState={{ selected: selected === option.name }}
              onPress={() => onChoose(option.name)}
              className={`min-h-11 justify-center rounded border px-2 ${selected === option.name ? "border-primaryGreen bg-lightPrimaryGreen" : "border-inputFieldBorder bg-white"}`}
            >
              <Text className="text-xs text-primaryBlack">{option.name}</Text>
            </ScalePressable>
          ),
        )}
      </View>
      <ScalePressable
        accessibilityRole="button"
        onPress={() => setShowAll(!showAll)}
        className="min-h-11 justify-center"
      >
        <Text className="text-xs text-primaryGreen">
          {showAll ? "Show fewer" : "See all categories"}
        </Text>
      </ScalePressable>
      <ScalePressable
        accessibilityRole="button"
        onPress={() => {
          setCreating(!creating);
          setError("");
        }}
        className="min-h-11 justify-center"
      >
        <Text className="text-xs text-primaryGreen">
          {creating ? "Cancel new category" : "Propose a new category"}
        </Text>
      </ScalePressable>
      {creating && (
        <View className="gap-3">
          <TextInput
            accessibilityLabel="New category name"
            value={name}
            onChangeText={(value) => {
              setName(value);
              setError("");
            }}
            maxLength={80}
            placeholder="Category name"
            placeholderTextColor="#545454"
            className="min-h-11 rounded border border-inputFieldBorder bg-white px-3 text-sm text-primaryBlack"
          />
          {!!error && (
            <Text className="text-xs text-validationError">{error}</Text>
          )}
          <CommonButton
            size="compact"
            buttonText="Use in preview"
            onPressFunc={() => {
              if (!name.trim()) {
                setError("Enter a category name.");
                return;
              }
              onChoose(name.trim());
              setCreating(false);
              setName("");
            }}
          />
        </View>
      )}
    </View>
  );
}
