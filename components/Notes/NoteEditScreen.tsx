import { PlanningHeading } from "@/components/Planning/PlanningPresentation";
import LoadingPulse from "@/components/ui/LoadingPulse";
import { useNoteDetail } from "@/hooks/useNotesData";
import type { SavedNote } from "@/api/apis/noteService";
import { useAuth } from "@/providers/AuthContexProvider";
import { usePreventRemove } from "@react-navigation/native";
// Manual and deterministic text entry share a private draft; only final Save writes to the server.
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter, useNavigation } from "expo-router";
import FeaturePage from "@/components/ui/FeaturePage";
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
function NoteEditForm({
  source,
  refreshError,
  retry,
}: {
  source?: SavedNote;
  refreshError?: unknown;
  retry: () => void;
}) {
  const [original] = useState(source);
  const router = useRouter();
  const { save, busy } = useShoppingNotes();
  const navigation = useNavigation();
  const [saved, setSaved] = useState(false);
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
  const initial = useRef(
    JSON.stringify({
      title: original?.title ?? "",
      category: original?.category ?? "Shopping",
      items: original?.items ?? items,
    }),
  );
  const dirty =
    JSON.stringify({ title, category, items }) !== initial.current ||
    !!text.trim();
  usePreventRemove(!saved && (busy || dirty), ({ data }) => {
    if (busy) return;
    showConfirm(
      "Discard unsaved Note changes?",
      () => navigation.dispatch(data.action),
      "Discard changes",
    );
  });
  useEffect(() => {
    if (saved) router.back();
  }, [saved, router]);
  const update = (itemId: string, patch: Partial<NoteItem>) => {
    setError("");
    setItems((current) =>
      current.map((row) => (row.id === itemId ? { ...row, ...patch } : row)),
    );
  };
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
          buttonText={busy ? "Saving..." : "Save note"}
          disabledCondition1={busy}
          onPressFunc={async () => {
            if (saving.current) return;
            try {
              const clean = normalizeItems(items);
              // Editing a completed note with newly unchecked items reopens shopping, never silently completes it.
              saving.current = true;
              await save(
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
              setSaved(true);
            } catch (failure) {
              setError((failure as Error).message);
            } finally {
              saving.current = false;
            }
          }}
        />
      }
    >
      <View pointerEvents={busy ? "none" : "auto"} className="gap-4">
        <PlanningHeading
          title={original ? "Update your list" : "Plan your shopping"}
          description="Add items manually or paste a list. Save when you are ready."
          icon="create-outline"
        />
        {!!refreshError && (
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Could not refresh Note. Retry"
            onPressFunc={retry}
          />
        )}
        <FeatureField
          appearance="planning"
          label="Title (optional; generated from item names if blank)"
          value={title}
          onChangeText={setTitle}
        />
        <FeatureChoice
          appearance="planning"
          label="Category"
          value={category}
          options={options}
          onChange={setCategory}
        />
        <View className="flex-row flex-wrap gap-2">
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
              One line per item: Rice | 2 | kg | brown | 3.50. Also accepts
              Rice, 2, kg or Rice 2 kg - brown. Parsing is local.
            </Text>
            <FeatureField
              appearance="planning"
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
                className="gap-3 rounded-2xl border border-inputFieldBorder bg-subtleSurface p-4"
              >
                <Text className="font-PlusJakartaSans-SemiBold text-sm">
                  Item {index + 1}
                </Text>
                <FeatureField
                  appearance="planning"
                  label="Item name"
                  value={row.name}
                  onChangeText={(name) => update(row.id, { name })}
                />
                <FeatureField
                  appearance="planning"
                  label="Quantity"
                  keyboardType="decimal-pad"
                  value={row.quantity}
                  onChangeText={(quantity) => update(row.id, { quantity })}
                />
                <FeatureChoice
                  appearance="planning"
                  label="Unit"
                  value={row.unit}
                  options={[...new Set([...NOTE_UNITS, row.unit])].map(
                    (value) => ({ id: value, name: value }),
                  )}
                  onChange={(unit) => update(row.id, { unit })}
                />
                <FeatureField
                  appearance="planning"
                  label="Detail (optional)"
                  value={row.detail}
                  onChangeText={(detail) => update(row.id, { detail })}
                />
                <FeatureField
                  appearance="planning"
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
      </View>
    </FeaturePage>
  );
}

// Fetch edit by server ID, including links absent from the current list page. Keep a dirty form mounted across refetches.
export default function NoteEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const query = useNoteDetail(id);
  const { user } = useAuth();
  if (id && query.data === undefined)
    return (
      <FeaturePage title="Edit Note">
        {query.isError ? (
          <>
            <Text className="text-sm text-primaryGray">
              {(query.error as { response?: { status?: number } }).response
                ?.status === 404
                ? "This Note no longer exists."
                : "The Note could not load."}
            </Text>
            <CommonButton
              buttonText="Retry"
              onPressFunc={() => void query.refetch()}
            />
          </>
        ) : (
          <LoadingPulse
            accessibilityLabel="Loading Note"
            className="h-32 rounded-lg bg-inputField"
          />
        )}
      </FeaturePage>
    );
  if (query.data?.expenseConverted)
    return (
      <FeaturePage title="Note is in Expenses">
        <Text className="text-sm text-primaryGray">
          This Note has been converted. Editing shopping items is locked.
        </Text>
      </FeaturePage>
    );
  return (
    <NoteEditForm
      key={user?.userId + ":" + (id || "new")}
      source={query.data}
      refreshError={query.error}
      retry={() => void query.refetch()}
    />
  );
}
