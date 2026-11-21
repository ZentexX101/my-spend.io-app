import {
  PlanningHeading,
  PlanningBadge,
  PlanningStats,
  PlanningCheck,
} from "@/components/Planning/PlanningPresentation";
import LoadingPulse from "@/components/ui/LoadingPulse";
// Shopping edits are a private draft. Only explicit Save/Complete writes, and Details saves progress before backend Expense conversion.
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter, useNavigation } from "expo-router";
import { usePreventRemove } from "@react-navigation/native";
import FeaturePage from "@/components/ui/FeaturePage";
import { FeatureField, ProgressBar } from "@/components/ui/FeatureControls";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useShoppingNotes } from "@/providers/ShoppingNotesProvider";
import { useNoteDetail } from "@/hooks/useNotesData";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
import { formatLocalMoney } from "@/utils/budget";
import { noteTotals, normalizeItems } from "@/utils/shoppingNotes";
import { nextNoteStatus, type SavedNote } from "@/api/apis/noteService";
import { getErrorMessage } from "@/utils/errrorHandler";
export default function NoteDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    query = useNoteDetail(id),
    { user } = useAuth();
  if (!id)
    return (
      <FeaturePage notifications title="Note unavailable">
        <Text className="text-sm text-primaryGray">
          Choose a Note from the Notes list.
        </Text>
      </FeaturePage>
    );
  if (query.data === undefined)
    return (
      <FeaturePage notifications title="Note details">
        {query.isError ? (
          <>
            <Text className="text-sm text-primaryGray">
              {(query.error as { response?: { status?: number } }).response
                ?.status === 404
                ? "This Note no longer exists. Return to Notes."
                : "The Note could not load."}
            </Text>
            <CommonButton
              buttonText="Retry Note"
              onPressFunc={() => void query.refetch()}
            />
          </>
        ) : (
          <LoadingPulse
            accessibilityLabel="Loading Note"
            className="h-40 rounded-xl bg-inputField"
          />
        )}
      </FeaturePage>
    );
  return (
    <NoteDetails
      key={user?.userId + ":" + id}
      note={query.data}
      refresh={() => void query.refetch()}
      fetchError={query.error}
    />
  );
}
function NoteDetails({
  note,
  refresh,
  fetchError,
}: {
  note: SavedNote;
  refresh: () => void;
  fetchError: unknown;
}) {
  const router = useRouter(),
    navigation = useNavigation(),
    navigate = useFeatureNavigation(),
    { progress, remove, setStatus, convert, verify, busy } = useShoppingNotes(),
    { user } = useAuth(),
    { showError, showConfirm, showInfo, showSuccess } = useAlertDialog();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const account = useRef(user?.userId);
  account.current = user?.userId;
  const [shopping, setShopping] = useState(false),
    [items, setItems] = useState(() => note.items.map((i) => ({ ...i }))),
    [leaving, setLeaving] = useState<null | "back" | "expense">(null),
    [uncertain, setUncertain] = useState(false);
  const dirty =
    shopping && JSON.stringify(items) !== JSON.stringify(note.items);
  useEffect(() => {
    if (!shopping || note.expenseConverted) {
      setItems(note.items.map((i) => ({ ...i })));
      if (note.expenseConverted) setShopping(false);
    }
  }, [note, shopping]);
  usePreventRemove(!leaving && (busy || dirty), ({ data }) => {
    if (busy) return;
    showConfirm(
      "Discard unsaved shopping changes?",
      () => navigation.dispatch(data.action),
      "Discard changes",
    );
  });
  useEffect(() => {
    if (leaving === "back") router.back();
    if (leaving === "expense") router.replace("/expense");
  }, [leaving, router]);
  const draftTotals = noteTotals(items),
    totals = shopping
      ? draftTotals
      : {
          count: note.totalItems,
          purchased: note.purchasedItems,
          progress: note.progress,
          estimated: note.estimatedTotal,
          actual: note.actualTotal,
        };
  const money = (v: number) => formatLocalMoney(v, user?.currency);
  const locked = busy || note.expenseConverted || uncertain;
  const task = async (fn: () => Promise<unknown>) => {
    const expected = user?.userId;
    try {
      await fn();
    } catch (e) {
      if (alive.current && account.current === expected)
        showError(getErrorMessage(e));
    }
  };
  const commit = async (complete = false) =>
    task(async () => {
      const clean = normalizeItems(items);
      if (complete && clean.some((i) => !i.purchased))
        throw Error("Purchase every item before completing shopping.");
      await progress(
        note.id,
        clean,
        complete ? "completed" : nextNoteStatus(clean),
      );
      setShopping(false);
      showSuccess("Shopping progress saved.");
    });
  const addExpense = () =>
    task(async () => {
      const clean = normalizeItems(items);
      if (!clean.some((i) => i.purchased))
        throw Error("Mark at least one purchased item.");
      try {
        await convert(note.id, { ...note, items: clean });
        showSuccess("Purchased items are in Expenses.");
        setLeaving("expense");
      } catch (e) {
        setUncertain(true);
        throw e;
      }
    });
  return (
    <FeaturePage
      notifications={!shopping && !uncertain}
      refreshBody
      title={shopping ? "Shopping mode" : "Note details"}
      refreshScopes={[["notes", "detail", note.id]]}
      refreshEnabled={!shopping && !busy && !uncertain}
    >
      {fetchError ? (
        <CommonButton
          variant="secondary"
          buttonText="Could not refresh Note. Retry"
          onPressFunc={refresh}
        />
      ) : null}
      <PlanningHeading
        title={note.title}
        description={note.category}
        icon="bag-handle-outline"
        accessory={<PlanningBadge status={note.status} />}
      />
      <Text className="text-xs text-primaryGray">
        Updated {new Date(note.updatedAt).toLocaleString()}
      </Text>
      {note.expenseConverted && (
        <Text className="text-sm text-primaryGreen">
          In Expenses · Editing shopping items is locked.
        </Text>
      )}
      {note.expenseConverted && note.purchasedItems < note.totalItems && (
        <Text className="text-xs text-primaryGray">
          Only purchased items were added. Remaining items in this Note are
          locked.
        </Text>
      )}
      <View className="gap-3 rounded-2xl border border-lightPrimaryGreen bg-lightPrimaryGreen p-4">
        <Text className="text-sm">
          Purchased {totals.purchased}/{totals.count} · {totals.progress}%
        </Text>
        <ProgressBar percent={totals.progress} />
        <PlanningStats
          metrics={[
            { label: "Estimated", value: money(totals.estimated) },
            { label: "Actual paid", value: money(totals.actual) },
          ]}
        />
      </View>
      {uncertain && (
        <View className="gap-3 rounded-2xl border border-alertBadge bg-alertSurface p-4">
          <Text className="text-xs text-primaryGray">
            Progress may already be saved. Verify the conversion result before
            another action.
          </Text>
          <CommonButton
            buttonText="Verify result"
            disabledCondition1={busy}
            onPressFunc={() =>
              void task(async () => {
                const result = await verify(note.id);
                if (result.expenseConverted) {
                  setUncertain(false);
                  setShopping(false);
                  showInfo("The server confirms this Note is in Expenses.");
                } else {
                  setUncertain(false);
                  showInfo(
                    "The current Note is not marked converted. If a previous request timed out, its conversion remains blocked until the outcome can be established.",
                  );
                }
              })
            }
          />
        </View>
      )}
      {!shopping ? (
        <View className="gap-2">
          <CommonButton
            buttonText="Start / resume shopping"
            disabledCondition1={locked || note.status === "archived"}
            onPressFunc={() => setShopping(true)}
          />
          <CommonButton
            variant="secondary"
            buttonText="Edit note"
            disabledCondition1={locked}
            onPressFunc={() =>
              navigate({ pathname: "/note-edit", params: { id: note.id } })
            }
          />
        </View>
      ) : (
        <>
          <Text className="text-xs text-primaryGray">
            Amount Paid is the total for the whole row. Blank uses quantity ×
            estimated unit price; zero stays zero. Changes save only using the
            buttons below.
          </Text>
          <CommonButton
            buttonText={busy ? "Saving..." : "Save progress"}
            disabledCondition1={locked}
            onPressFunc={() => void commit()}
          />
          <CommonButton
            buttonText="Complete shopping"
            disabledCondition1={
              locked || !totals.count || totals.purchased !== totals.count
            }
            onPressFunc={() =>
              showConfirm(
                "Save all items as completed?",
                () => {
                  void commit(true);
                },
                "Complete shopping",
              )
            }
          />
          <CommonButton
            variant="secondary"
            buttonText="Cancel shopping changes"
            disabledCondition1={busy}
            onPressFunc={() => {
              setItems(note.items.map((i) => ({ ...i })));
              setShopping(false);
            }}
          />
        </>
      )}
      {items.map((row) => (
        <View
          key={row.id}
          className={`gap-3 rounded-2xl border border-inputFieldBorder p-4 ${row.purchased ? "bg-lightPrimaryGreen" : "bg-white"}`}
        >
          <Text className="font-PlusJakartaSans-SemiBold text-sm">
            {row.name}
          </Text>
          <Text className="text-xs text-primaryGray">
            {row.quantity} {row.unit} {row.detail ? "· " + row.detail : ""}
          </Text>
          <Text className="text-xs text-primaryGray">
            Estimated unit price {money(Number(row.estimated || 0))} ·{" "}
            {row.purchased ? "Purchased" : "Pending"}
          </Text>
          {shopping && !note.expenseConverted && (
            <>
              <ScalePressable
                disabled={locked}
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked: row.purchased,
                  disabled: locked,
                }}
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
                className="min-h-12 flex-row items-center gap-3 rounded-xl bg-lightPrimaryGreen px-3"
              >
                <PlanningCheck checked={row.purchased} />
                <Text className="text-sm text-primaryGreen">
                  {row.purchased ? "Purchased" : "Mark purchased"}
                </Text>
              </ScalePressable>
              <FeatureField
                appearance="planning"
                label="Amount Paid (row total, optional)"
                keyboardType="decimal-pad"
                value={row.actual}
                editable={!locked && row.purchased}
                onChangeText={(actual) =>
                  setItems((current) =>
                    current.map((item) =>
                      item.id === row.id ? { ...item, actual } : item,
                    ),
                  )
                }
              />
            </>
          )}
        </View>
      ))}
      <CommonButton
        buttonText={
          note.expenseConverted
            ? "Already in Expenses"
            : busy
              ? "Saving..."
              : "Add to Expenses"
        }
        disabledCondition1={locked || !totals.purchased}
        onPressFunc={() => void addExpense()}
      />
      {!shopping && (
        <>
          <CommonButton
            variant="secondary"
            buttonText={
              note.status === "archived" ? "Restore note" : "Archive note"
            }
            disabledCondition1={busy || uncertain}
            onPressFunc={() =>
              void task(async () => {
                await setStatus(
                  note.id,
                  note.status === "archived" ? "active" : "archived",
                );
              })
            }
          />
          <CommonButton
            variant="destructive"
            buttonText="Delete note"
            disabledCondition1={busy || uncertain}
            onPressFunc={() =>
              showConfirm(
                note.expenseConverted
                  ? "Delete this Note only? Its linked Expense will remain."
                  : "Delete this Note? Expense records remain unchanged.",
                () => {
                  void task(async () => {
                    await remove(note.id);
                    setLeaving("back");
                  });
                },
                "Delete Note",
              )
            }
          />
        </>
      )}
    </FeaturePage>
  );
}
