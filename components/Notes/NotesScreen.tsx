import Pagination from "@/components/ui/Pagination";
import usePaginationBack from "@/hooks/usePaginationBack";
import useLogParams, { useLogTotal } from "@/hooks/useLogParams";
import { pageCount } from "@/utils/pagination";
import { useAuth } from "@/providers/AuthContexProvider";
import { formatLocalMoney } from "@/utils/budget";
import {
  PlanningBadge,
  PlanningHeading,
} from "@/components/Planning/PlanningPresentation";
import useScreenRefresh from "@/hooks/useScreenRefresh";
import LoadingPulse from "@/components/ui/LoadingPulse";
import type { SavedNote } from "@/api/apis/noteService";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Server search/filter/page results use recycled rows and the existing UI-thread green scrollbar.
import { useEffect, useState, useRef, useCallback } from "react";
import { Text, View } from "react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import FeaturePage from "@/components/ui/FeaturePage";
import {
  FeatureChoice,
  FeatureField,
  ProgressBar,
} from "@/components/ui/FeatureControls";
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
  const { user } = useAuth();
  const { busy, convert, remove } = useShoppingNotes();
  const { showError, showConfirm, showSuccess, isVisible } = useAlertDialog();
  const categories = useCatalogOptions("Expense", EXPENSE_CATEGORY_OPTIONS);
  const [paging, setPaging] = useLogParams({ page: 1 });
  const page = paging.page;
  const setPage = useCallback(
    (page: number) => setPaging({ page }),
    [setPaging],
  );
  const listRef = useRef<FlashListRef<SavedNote>>(null);
  const previousPage = useRef(page);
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
  const total = useLogTotal(
    user?.userId,
    { page, limit: 8, searchText: query, status, category },
    remote.data?.totalNotes,
  );
  const totalPages = pageCount(total ?? 0, 8);
  usePaginationBack(
    page,
    setPage,
    () => {
      if (filters) {
        setFilters(false);
        return true;
      }
      return false;
    },
    busy || isVisible,
  );
  useEffect(() => {
    if (previousPage.current !== page && !remote.isPending && !remote.isError) {
      previousPage.current = page;
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [page, remote.isPending, remote.isError]);
  const refresh = useScreenRefresh(
    [
      [
        "notes",
        "list",
        { page, limit: 8, searchText: query, status, category },
      ],
    ],
    !busy,
  );
  useEffect(() => {
    if (remote.data && page > 1 && remote.data.notes.length === 0)
      setPage(Math.max(1, Math.ceil(remote.data.totalNotes / 8)));
  }, [remote.data, page, setPage]);
  return (
    <FeaturePage notifications title="Shopping Notes" scroll={false}>
      <View className="gap-3 p-4">
        {refresh.feedback}
        <CommonButton
          buttonText="Create note"
          onPressFunc={() => navigate("/note-edit")}
        />
        <FeatureField
          appearance="planning"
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
              appearance="planning"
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
              appearance="planning"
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
          ref={listRef}
          data={remote.isFetching ? [] : results}
          refreshControl={refresh.control}
          alwaysBounceVertical
          ListHeaderComponent={
            (remote.isPending || remote.isFetching) ? (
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
            <Text className="rounded-2xl border border-inputFieldBorder bg-subtleSurface p-4 text-center text-sm leading-6 text-primaryGray">
              {(remote.isPending || remote.isFetching)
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
                className="mb-3 gap-3 rounded-2xl border border-inputFieldBorder bg-white p-4"
              >
                <PlanningHeading
                  title={item.title}
                  description={item.category}
                  icon="document-text-outline"
                  accessory={<PlanningBadge status={item.status} />}
                />
                <View className="rounded-xl bg-subtleSurface px-3 py-2">
                  <Text className="text-xs text-primaryGray">
                    {totals.purchased}/{totals.count} purchased
                  </Text>
                </View>
                <ProgressBar percent={item.progress} />
                <View className="flex-row flex-wrap justify-between gap-2 border-t border-inputFieldBorder pt-3">
                  <Text className="text-xs text-primaryGray">
                    Estimated{" "}
                    <Text className="font-PlusJakartaSans-SemiBold text-primaryBlack">
                      {formatLocalMoney(item.estimatedTotal, user?.currency)}
                    </Text>
                  </Text>
                  <Text className="text-xs text-primaryGray">
                    Paid{" "}
                    <Text className="font-PlusJakartaSans-SemiBold text-primaryBlack">
                      {formatLocalMoney(item.actualTotal, user?.currency)}
                    </Text>
                  </Text>
                </View>
                <Text className="text-xs text-primaryGray">
                  Updated {new Date(item.updatedAt).toLocaleString()}
                </Text>
                {item.expenseConverted && (
                  <Text className="text-xs text-primaryGreen">In Expenses</Text>
                )}
                <View className="flex-row flex-wrap gap-2">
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
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          busy={remote.isFetching || busy}
        />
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
