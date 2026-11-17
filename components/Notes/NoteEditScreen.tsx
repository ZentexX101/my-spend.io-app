// Manual and deterministic text entry share a draft; Cancel never writes to the session store.
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import FeaturePage, { LocalNotice } from "@/components/ui/FeaturePage";
import { FeatureChoice, FeatureField } from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useShoppingNotes } from "@/providers/ShoppingNotesProvider";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import {
  autoTitle,
  emptyNoteItem,
  localId,
  NOTE_CATEGORIES,
  NOTE_UNITS,
  normalizeItems,
  parseNoteText,
  type NoteItem,
} from "@/utils/shoppingNotes";
export default function NoteEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { notes, save } = useShoppingNotes();
  const original = notes.find((row) => row.id === id);
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const options = [
    ...new Set([
      ...NOTE_CATEGORIES,
      ...categories.map((row) => row.name),
      ...(original ? [original.category] : []),
    ]),
  ].map((value) => ({ id: value, name: value }));
  const [title, setTitle] = useState(original?.title ?? "");
  const [category, setCategory] = useState(original?.category ?? "Shopping");
  const [items, setItems] = useState<NoteItem[]>(
    () => original?.items.map((row) => ({ ...row })) ?? [emptyNoteItem()],
  );
  const [mode, setMode] = useState<"manual" | "text">("manual");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const saving = useRef(false),
    newId = useRef(localId());
  const { showConfirm } = useAlertDialog();
  const update = (itemId: string, patch: Partial<NoteItem>) => {
    setError("");
    setItems((current) =>
      current.map((row) => (row.id === itemId ? { ...row, ...patch } : row)),
    );
  };
  if (id && !original)
    return (
      <FeaturePage title="Note unavailable">
        <Text>This note was removed. Go back to Notes.</Text>
      </FeaturePage>
    );
  const applyText = (replace: boolean) => {
    const parsed = parseNoteText(text);
    if (parsed.errors.length) return setError(parsed.errors.join("\n"));
    const apply = () => {
      setItems((current) =>
        replace
          ? parsed.items
          : [...current.filter((row) => row.name.trim()), ...parsed.items],
      );
      setMode("manual");
      setError("");
      setText("");
    };
    if (replace && items.some((row) => row.name.trim()))
      showConfirm(
        "Replace the current draft items with the parsed lines?",
        apply,
        "Replace draft items",
      );
    else apply();
  };
  return (
    <FeaturePage
      title={original ? "Edit note" : "Create note"}
      action={
        <CommonButton
          buttonText="Save local note"
          onPressFunc={() => {
            if (saving.current) return;
            try {
              const clean = normalizeItems(items);
              // Editing a completed note with newly unchecked items reopens shopping, never silently completes it.
              save(
                {
                  id: original?.id ?? newId.current,
                  title: title.trim() || autoTitle(clean),
                  category,
                  items: clean,
                  status:
                    original?.status === "completed" &&
                    clean.some((row) => !row.purchased)
                      ? "shopping"
                      : (original?.status ?? "active"),
                  updatedAt: Date.now(),
                },
                Boolean(original),
              );
              saving.current = true;
              router.back();
            } catch (failure) {
              setError((failure as Error).message);
            }
          }}
        />
      }
    >
      <LocalNotice />
      <FeatureField
        label="Title (optional; generated from item names if blank)"
        value={title}
        onChangeText={setTitle}
      />
      <FeatureChoice
        label="Category"
        value={category}
        options={options}
        onChange={setCategory}
      />
      <View className="flex-row gap-2">
        <CommonButton
          size="compact"
          variant={mode === "manual" ? "primary" : "secondary"}
          buttonText="Manual items"
          onPressFunc={() => setMode("manual")}
        />
        <CommonButton
          size="compact"
          variant={mode === "text" ? "primary" : "secondary"}
          buttonText="Text entry"
          onPressFunc={() => setMode("text")}
        />
      </View>
      {!!error && (
        <Text
          accessibilityRole="alert"
          className="text-sm text-validationError"
        >
          {error}
        </Text>
      )}
      {mode === "text" ? (
        <>
          <Text className="text-xs text-primaryGray">
            One line per item: Rice | 2 | kg | brown | 3.50. Also accepts Rice,
            2, kg or Rice 2 kg - brown. Parsing is local.
          </Text>
          <FeatureField
            label="Item lines"
            multiline
            value={text}
            onChangeText={setText}
            style={{ minHeight: 140, textAlignVertical: "top" }}
          />
          <CommonButton
            buttonText="Append parsed items"
            onPressFunc={() => applyText(false)}
          />
          <CommonButton
            variant="secondary"
            buttonText="Replace draft items"
            onPressFunc={() => applyText(true)}
          />
        </>
      ) : (
        <>
          {items.map((row, index) => (
            <View
              key={row.id}
              className="gap-3 rounded-xl border border-inputFieldBorder p-4"
            >
              <Text className="font-PlusJakartaSans-SemiBold text-sm">
                Item {index + 1}
              </Text>
              <FeatureField
                label="Item name"
                value={row.name}
                onChangeText={(name) => update(row.id, { name })}
              />
              <FeatureField
                label="Quantity"
                keyboardType="decimal-pad"
                value={row.quantity}
                onChangeText={(quantity) => update(row.id, { quantity })}
              />
              <FeatureChoice
                label="Unit"
                value={row.unit}
                options={[...new Set([...NOTE_UNITS, row.unit])].map(
                  (value) => ({ id: value, name: value }),
                )}
                onChange={(unit) => update(row.id, { unit })}
              />
              <FeatureField
                label="Detail (optional)"
                value={row.detail}
                onChangeText={(detail) => update(row.id, { detail })}
              />
              <FeatureField
                label="Estimated unit price (optional)"
                value={row.estimated}
                keyboardType="decimal-pad"
                onChangeText={(estimated) => update(row.id, { estimated })}
              />
              <CommonButton
                size="compact"
                variant="secondary"
                buttonText="Remove item"
                onPressFunc={() =>
                  setItems((current) =>
                    current.filter((item) => item.id !== row.id),
                  )
                }
              />
            </View>
          ))}
          <CommonButton
            variant="secondary"
            buttonText="Add item"
            onPressFunc={() =>
              setItems((current) => [...current, emptyNoteItem()])
            }
          />
        </>
      )}
    </FeaturePage>
  );
}
