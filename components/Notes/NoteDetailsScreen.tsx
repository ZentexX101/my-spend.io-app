import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Shopping progress stays a draft until Save/Complete; conversion remains a truthful API-pending action.
import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import FeaturePage, { LocalNotice } from "@/components/ui/FeaturePage";
import { FeatureField, ProgressBar } from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useShoppingNotes } from "@/providers/ShoppingNotesProvider";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { formatLocalMoney } from "@/utils/budget";
import {
  normalizeItems,
  noteTotals,
  type ShoppingNote,
} from "@/utils/shoppingNotes";
export default function NoteDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes } = useShoppingNotes();
  const note = notes.find((row) => row.id === id);
  if (!note)
    return (
      <FeaturePage title="Note unavailable">
        <Text>This note no longer exists. Return to Notes.</Text>
      </FeaturePage>
    );
  return <NoteDetails key={`${note.id}:${note.updatedAt}`} note={note} />;
}
function NoteDetails({ note }: { note: ShoppingNote }) {
  const router = useRouter();
  const navigate = useFeatureNavigation();
  const { save, remove } = useShoppingNotes();
  const { user } = useAuth();
  const { showError, showConfirm, showInfo } = useAlertDialog();
  const [shopping, setShopping] = useState(false);
  const [items, setItems] = useState(() =>
    note.items.map((row) => ({ ...row })),
  );
  const totals = noteTotals(items);
  const money = (value: number) => formatLocalMoney(value, user?.currency);
  const commit = (complete = false) => {
    try {
      const normalized = normalizeItems(items);
      save(
        {
          ...note,
          items: normalized,
          status: complete ? "completed" : "shopping",
        },
        true,
      );
      setShopping(false);
    } catch (failure) {
      showError((failure as Error).message);
    }
  };
  const convert = () =>
    showInfo(
      "The website sends this note ID to its conversion API. The server's expense mapping is not available in the frontend, so this preview creates no expense. API integration will connect this action.",
      "Add to Expenses · API pending",
    );
  return (
    <FeaturePage title={shopping ? "Shopping mode" : "Note details"}>
      <LocalNotice />
      <Text className="font-PlusJakartaSans-SemiBold text-lg">
        {note.title}
      </Text>
      <Text className="text-xs text-primaryGray">
        {note.category} · {note.status}
      </Text>
      <View className="gap-2 rounded-xl bg-inputField p-4">
        <Text className="text-sm">
          Purchased {totals.purchased}/{totals.count} · {totals.progress}%
        </Text>
        <ProgressBar percent={totals.progress} />
        <Text className="text-sm">
          Estimated {money(totals.estimated)} · Actual {money(totals.actual)}
        </Text>
      </View>
      {!shopping ? (
        <View className="gap-2">
          <CommonButton
            buttonText="Start / resume shopping"
            disabledCondition1={note.status === "archived"}
            onPressFunc={() => setShopping(true)}
          />
          <CommonButton
            variant="secondary"
            buttonText="Edit note"
            onPressFunc={() =>
              navigate({ pathname: "/note-edit", params: { id: note.id } })
            }
          />
        </View>
      ) : (
        <>
          <Text className="text-xs text-primaryGray">
            Actual price is the total for this item line. Blank uses quantity ×
            estimated unit price; zero is kept as zero. Changes save only with
            the buttons below.
          </Text>
          <CommonButton
            buttonText="Save progress"
            onPressFunc={() => commit()}
          />
          <Text className="text-xs text-primaryGray">
            Complete becomes available after every item is marked purchased.
          </Text>
          <CommonButton
            buttonText="Complete shopping"
            disabledCondition1={
              !totals.count || totals.purchased !== totals.count
            }
            onPressFunc={() =>
              showConfirm(
                "Save all items as completed?",
                () => commit(true),
                "Complete shopping",
              )
            }
          />
          <CommonButton
            variant="secondary"
            buttonText="Cancel shopping changes"
            onPressFunc={() => {
              setItems(note.items.map((row) => ({ ...row })));
              setShopping(false);
            }}
          />
        </>
      )}
      {items.map((row) => (
        <View
          key={row.id}
          className="gap-2 rounded-xl border border-inputFieldBorder p-4"
        >
          <Text className="font-PlusJakartaSans-SemiBold text-sm">
            {row.name}
          </Text>
          <Text className="text-xs text-primaryGray">
            {row.quantity} {row.unit} {row.detail ? `· ${row.detail}` : ""}
          </Text>
          <Text className="text-xs text-primaryGray">
            Estimated unit price {money(Number(row.estimated || 0))} ·{" "}
            {row.purchased ? "Purchased" : "Pending"}
          </Text>
          {shopping && (
            <>
              <ScalePressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: row.purchased }}
                onPress={() =>
                  setItems((current) =>
                    current.map((item) =>
                      item.id === row.id
                        ? {
                            ...item,
                            purchased: !item.purchased,
                            actual: item.purchased ? "" : item.actual,
                          }
                        : item,
                    ),
                  )
                }
                className="min-h-12 justify-center rounded bg-inputField px-3"
              >
                <Text className="text-primaryGreen">
                  {row.purchased ? "☑ Purchased" : "☐ Mark purchased"}
                </Text>
              </ScalePressable>
              <FeatureField
                label="Actual total price (optional)"
                keyboardType="decimal-pad"
                value={row.actual}
                onChangeText={(actual) =>
                  setItems((current) =>
                    current.map((item) =>
                      item.id === row.id
                        ? {
                            ...item,
                            actual,
                            purchased: actual.trim() !== "" || item.purchased,
                          }
                        : item,
                    ),
                  )
                }
              />
            </>
          )}
        </View>
      ))}
      {!shopping && (
        <>
          <CommonButton
            buttonText="Add to Expenses"
            disabledCondition1={!totals.purchased}
            onPressFunc={convert}
          />
          <CommonButton
            variant="secondary"
            buttonText={
              note.status === "archived" ? "Restore note" : "Archive note"
            }
            onPressFunc={() =>
              save(
                {
                  ...note,
                  status: note.status === "archived" ? "active" : "archived",
                },
                true,
              )
            }
          />
          <CommonButton
            variant="destructive"
            buttonText="Delete note"
            onPressFunc={() =>
              showConfirm(
                "Delete only this local note? Expense records remain unchanged.",
                () => {
                  remove(note.id);
                  router.back();
                },
                "Delete note",
              )
            }
          />
        </>
      )}
    </FeaturePage>
  );
}
