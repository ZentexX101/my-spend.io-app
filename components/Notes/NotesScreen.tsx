import { useFeatureNavigation } from "@/hooks/useFeatureNavigation";
// Native Notes list: local search/filter and recycled rows, shared with Home's session store.
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import FeaturePage, { LocalNotice } from "@/components/ui/FeaturePage";
import { FeatureChoice, FeatureField } from "@/components/ui/FeatureControls";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import ScalePressable from "@/components/ui/ScalePressable";
import CommonButton from "@/components/CommonButton";
import { useShoppingNotes } from "@/providers/ShoppingNotesProvider";
import {
  NOTE_STATUSES,
  noteTotals,
  type ShoppingNote,
} from "@/utils/shoppingNotes";
const NoteList = Animated.createAnimatedComponent(FlashList<ShoppingNote>);
export default function NotesScreen() {
  const navigate = useFeatureNavigation();
  const { notes } = useShoppingNotes();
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
  const results = useMemo(
    () =>
      notes
        .filter(
          (note) =>
            (!status || note.status === status) &&
            (!category || note.category === category) &&
            `${note.title} ${note.items.map((row) => row.name).join(" ")}`
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        )
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [notes, status, category, query],
  );
  return (
    <FeaturePage title="Shopping Notes" scroll={false}>
      <View className="gap-3 p-4">
        <LocalNotice />
        <CommonButton
          buttonText="Create note"
          onPressFunc={() => navigate("/note-edit")}
        />
        <FeatureField
          label="Search notes or items"
          value={query}
          onChangeText={setQuery}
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
              onChange={setStatus}
            />
            <FeatureChoice
              label="Category"
              value={category}
              options={[
                { id: "", name: "All categories" },
                ...[...new Set(notes.map((row) => row.category))].map((id) => ({
                  id,
                  name: id,
                })),
              ]}
              onChange={setCategory}
            />
            <CommonButton
              size="compact"
              variant="secondary"
              buttonText="Clear filters"
              onPressFunc={() => {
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
        <NoteList
          data={results}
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
              {notes.length
                ? "No notes match these filters."
                : "No notes yet. Create a manual list or paste item lines."}
            </Text>
          }
          renderItem={({ item }) => {
            const totals = noteTotals(item.items);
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
                <Text className="text-xs text-primaryGreen">View note →</Text>
              </ScalePressable>
            );
          }}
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
