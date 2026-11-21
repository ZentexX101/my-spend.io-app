import useScreenRefresh from "@/hooks/useScreenRefresh";
import LoadingPulse from "@/components/ui/LoadingPulse";
import type { SavedNote } from "@/api/apis/noteService";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Server search/filter/page results use recycled rows and the existing UI-thread green scrollbar.
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import FeaturePage from "@/components/ui/FeaturePage";
import { FeatureChoice, FeatureField } from "@/components/ui/FeatureControls";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import ScalePressable from "@/components/ui/ScalePressable";
import CommonButton from "@/components/CommonButton";
import { useShoppingNotes } from "@/providers/ShoppingNotesProvider";
import { useNotesList } from "@/hooks/useNotesData";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { EXPENSE_CATEGORY_OPTIONS } from "@/utils/constants/expense";
import { NOTE_STATUSES, NOTE_CATEGORIES } from "@/utils/shoppingNotes";
const NoteList = Animated.createAnimatedComponent(FlashList<SavedNote>);
export default function NotesScreen() {
  const navigate = useFeatureNavigation();
  const { busy, convert, remove } = useShoppingNotes();
  const { showError, showConfirm, showSuccess } = useAlertDialog();
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [filters, setFilters] = useState(false);
  const [height, setHeight] = useState(0),
    [content, setContent] = useState(0);
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });
  const remote = useNotesList({
    page,
    limit: 8,
    searchText: query,
    status,
    category,
  });
  const results = remote.data?.notes ?? [];
  const refresh = useScreenRefresh([["notes", "list", { page, limit: 8, searchText: query, status, category }]], !busy);
  useEffect(() => {
    if (remote.data && page > 1 && remote.data.notes.length === 0)
      setPage(Math.max(1, Math.ceil(remote.data.totalNotes / 8)));
  }, [remote.data, page]);
  return (
    <FeaturePage title="Shopping Notes" scroll={false}>
      <View className="gap-3 p-4">
        {refresh.feedback}
        <CommonButton
          buttonText="Create note"
          onPressFunc={() => navigate("/note-edit")}
        />
        <FeatureField
          label="Search notes or items"
          value={query}
          onChangeText={(value) => {
            setPage(1);
            setQuery(value);
          }}
        />
        <CommonButton
          variant="secondary"
          size="compact"
          buttonText={filters ? "Hide filters" : "Filters"}
          onPressFunc={() => setFilters(!filters)}
        />
        {filters && (
          <>
            <FeatureChoice
              label="Status"
              value={status}
              options={[
                { id: "", name: "All statuses" },
                ...NOTE_STATUSES.map((id) => ({ id, name: id })),
              ]}
              onChange={(value) => {
                setPage(1);
                setStatus(value);
              }}
            />
            <FeatureChoice
              label="Category"
              value={category}
              options={[
                { id: "", name: "All categories" },
                ...[
                  ...new Set([
                    ...NOTE_CATEGORIES,
                    ...categories.map((row) => row.name),
                    ...(category ? [category] : []),
                  ]),
                ].map((id) => ({
                  id,
                  name: id,
                })),
              ]}
              onChange={(value) => {
                setPage(1);
                setCategory(value);
              }}
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="Clear filters"
              onPressFunc={() => {
                setPage(1);
                setStatus("");
                setCategory("");
                setQuery("");
              }}
            />
          </>
        )}
      </View>
      <View
        className="flex-1"
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      >
        {remote.isError && (
          <CommonButton
            variant="secondary"
            buttonText="Retry Notes"
            onPressFunc={() => void remote.refetch()}
          />
        )}
        <NoteList
          data={results}
          refreshControl={refresh.control}
          alwaysBounceVertical
          ListHeaderComponent={
            remote.isPending ? (
              <LoadingPulse
                accessibilityLabel="Loading Notes"
                className="h-40 rounded-lg bg-inputField"
              />
            ) : null
          }
          keyExtractor={(row) => row.id}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(_, value) => setContent(value)}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          maintainVisibleContentPosition={{ disabled: true }}
          ListEmptyComponent={
            <Text className="p-4 text-sm text-primaryGray">
              {remote.isPending
                ? "Loading Notes..."
                : remote.isError
                  ? "Notes could not load."
                  : query || status || category
                    ? "No notes match these filters."
                    : "No notes yet. Create a manual list or paste item lines."}
            </Text>
          }
          renderItem={({ item }) => {
            const totals = {
              purchased: item.purchasedItems,
              count: item.totalItems,
            };
            return (
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.title}`}
                onPress={() =>
                  navigate({
                    pathname: "/note-details",
                    params: { id: item.id },
                  })
                }
                className="mb-3 gap-2 rounded-xl border border-inputFieldBorder p-4"
              >
                <Text
                  numberOfLines={2}
                  className="font-PlusJakartaSans-SemiBold text-sm"
                >
                  {item.title}
                </Text>
                <Text className="text-xs text-primaryGray">
                  {item.category} · {item.status} · {totals.purchased}/
                  {totals.count} purchased
                </Text>
                {item.expenseConverted && (
                  <Text className="text-xs text-primaryGreen">In Expenses</Text>
                )}
                <View className="flex-row gap-2">
                  <CommonButton
                    size="compact"
                    variant="secondary"
                    buttonText="Add to Expenses"
                    disabledCondition1={
                      busy || item.expenseConverted || !item.purchasedItems
                    }
                    onPressFunc={() =>
                      void convert(item.id)
                        .then(() =>
                          showSuccess("Purchased items are in Expenses."),
                        )
                        .catch((e) => showError((e as Error).message))
                    }
                  />
                  <CommonButton
                    size="compact"
                    variant="secondary"
                    buttonText="Delete"
                    disabledCondition1={busy}
                    onPressFunc={() =>
                      showConfirm(
                        "Delete this Note only? Any linked Expense remains.",
                        () => {
                          void remove(item.id).catch((e) =>
                            showError((e as Error).message),
                          );
                        },
                        "Delete Note",
                      )
                    }
                  />
                </View>
                <Text className="text-xs text-primaryGreen">View note →</Text>
              </ScalePressable>
            );
          }}
        />
        <View className="flex-row items-center justify-between gap-2 p-2">
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Previous"
            disabledCondition1={page <= 1 || remote.isFetching}
            onPressFunc={() => setPage(page - 1)}
          />
          <Text className="text-xs text-primaryGray">
            Page {page} - {remote.data?.totalNotes ?? "..."} Notes
          </Text>
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Next"
            disabledCondition1={
              remote.isFetching ||
              !remote.data ||
              page * 8 >= remote.data.totalNotes
            }
            onPressFunc={() => setPage(page + 1)}
          />
        </View>
        <ScrollIndicator
          contentHeight={content}
          viewportHeight={height}
          scrollOffset={0}
          animatedScrollOffset={offset}
          measuredTrackHeight={height}
          trackStyle={{ top: 0, bottom: 0, right: 3 }}
        />
      </View>
    </FeaturePage>
  );
}
