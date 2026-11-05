// Coordinates the Income preview, applied filters, searchable log and navigation.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomeFilterPanel from "@/components/Income/IncomeFilterPanel";
import IncomeIconButton, {
  IncomeIcon,
} from "@/components/Income/IncomeIconButton";
import IncomeOverview from "@/components/Income/IncomeOverview";
import IncomeLogRow from "@/components/Income/IncomeLogRow";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import IncomeActionMenu, {
  type IncomeRowAction,
} from "@/components/Income/IncomeActionMenu";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import useIncomeFilterPosition from "@/hooks/useIncomeFilterPosition";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import type { IncomeEntry, IncomeLogFilters } from "@/types/Income";
import {
  INITIAL_INCOME_LOG_FILTERS,
  INCOME_PREVIEW_PERIOD,
} from "@/utils/constants/income";
import {
  buildIncomePreviewOverview,
  filterIncomeEntries,
  formatIncomeAmount as formatAmount,
  formatIncomeDateRange,
} from "@/utils/income";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  SectionList,
  Text,
  TextInput,
  View,
  type LayoutRectangle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_HEIGHT = 72;

export default function IncomeScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { showInfo, showAlert } = useAlertDialog();
  const { entries, deleteIncome } = useIncomePreview();
  const [rowMenu, setRowMenu] = useState<{
    id: string;
    anchor: LayoutRectangle;
  } | null>(null);
  const menuRequestRef = useRef(0);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<IncomeLogFilters>(() => ({
    ...INITIAL_INCOME_LOG_FILTERS,
    categories: [],
  }));

  // Reserve the tab bar and floating logo's overhang.
  const filterBottomClearance = bottom + TAB_BAR_HEIGHT + 24;
  const filterPosition = useIncomeFilterPosition(filterBottomClearance);

  const {
    rootRef,
    toolbarRef,
    listRef,
    anchor: filterAnchor,
    viewport,
    open: openFilter,
    close: closeFilter,
  } = filterPosition;

  const appliedDateLabel = formatIncomeDateRange(filters);
  const overview = useMemo(
    () => buildIncomePreviewOverview(entries, INCOME_PREVIEW_PERIOD),
    [entries],
  );

  const closeRowMenu = useCallback(() => {
    menuRequestRef.current += 1;
    setRowMenu(null);
  }, []);
  useFocusEffect(useCallback(() => () => closeRowMenu(), [closeRowMenu]));
  useEffect(
    () => closeRowMenu(),
    [viewport.width, viewport.height, closeRowMenu],
  );

  const openRowMenu = (entry: IncomeEntry, windowAnchor: LayoutRectangle) => {
    Keyboard.dismiss();
    const request = ++menuRequestRef.current;
    rootRef.current?.measureInWindow((x, y) => {
      if (request !== menuRequestRef.current) return;
      setRowMenu({
        id: entry.id,
        anchor: {
          ...windowAnchor,
          x: windowAnchor.x - x,
          y: windowAnchor.y - y,
        },
      });
    });
  };

  const handleRowAction = (action: IncomeRowAction) => {
    if (!rowMenu) return;
    const id = rowMenu.id;
    closeRowMenu();
    if (action === "edit") {
      router.push({ pathname: "/edit-income", params: { id } });
    } else if (action === "details") {
      router.push({ pathname: "/income-details", params: { id } });
    } else {
      showAlert({
        type: "warning",
        presentation: "destructive-confirm",
        title: "Are you sure you want to delete this Income Entry?",
        message: "This action cannot be undone.",
        showCancel: true,
        cancelText: "Cancel",
        confirmText: "Delete",
        onConfirm: () => deleteIncome(id),
      });
    }
  };

  const comingNext = (feature: string) => {
    showInfo(`${feature} will be connected in its next checkpoint.`, feature);
  };

  const openAddIncome = () => {
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "income" },
    });
  };

  const sections = useMemo(() => {
    const results = filterIncomeEntries(entries, filters, search);

    // One result section, without month headings.
    // Empty sections allow ListEmptyComponent to display correctly.
    return results.length > 0 ? [{ key: "income-log", data: results }] : [];
  }, [entries, search, filters]);

  const hasSearchOrFilters = Boolean(
    search.trim() ||
    filters.startDate ||
    filters.endDate ||
    filters.categories.length > 0 ||
    filters.method !== "Default",
  );

  return (
    <View
      ref={rootRef}
      collapsable={false}
      className="flex-1 bg-white"
      onLayout={filterPosition.onRootLayout}
    >
      <IncomePageHeader
        title="My Income"
        titleSize="base"
        onBack={() => router.back()}
        onOptions={() => comingNext("Income page options")}
      />

      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(item) => item.id}
        onLayout={filterPosition.onListLayout}
        onContentSizeChange={filterPosition.onContentSizeChange}
        onScroll={filterPosition.onScroll}
        onMomentumScrollEnd={filterPosition.onScrollEnd}
        scrollEventThrottle={16}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: bottom + TAB_BAR_HEIGHT + 32,
        }}
        ListFooterComponent={
          <View style={{ height: filterPosition.extraBottomSpace }} />
        }
        ListHeaderComponent={
          <View className="gap-5 pb-3">
            <IncomeOverview
              data={overview}
              formatAmount={formatAmount}
              onReports={() => comingNext("Income reports")}
              onDateRange={() => comingNext("Overview date range")}
              onAdd={openAddIncome}
            />

            <View>
              <Text className="mb-2 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                Income Log
              </Text>

              <View
                ref={toolbarRef}
                collapsable={false}
                className="flex-row items-center"
              >
                <View className="min-h-11 min-w-0 flex-1 flex-row items-center gap-2 rounded border border-inputFieldBorder px-2">
                  <IncomeIcon
                    name="search"
                    size={16}
                    className="text-primaryGray"
                  />
                  <TextInput
                    accessibilityLabel="Search income"
                    placeholder="Search"
                    value={search}
                    onChangeText={setSearch}
                    autoCorrect={false}
                    returnKeyType="search"
                    className="min-w-0 flex-1 py-2 font-PlusJakartaSans-Regular text-xs text-primaryBlack"
                  />
                </View>

                <IncomeIconButton
                  icon="options-outline"
                  label="Filter income log"
                  onPress={openFilter}
                />
                <IncomeIconButton
                  icon="download-outline"
                  label="Download income log"
                  onPress={() => comingNext("Income export")}
                />
                <IncomeIconButton
                  icon="add"
                  label="Add income"
                  tone="solid"
                  onPress={openAddIncome}
                />
              </View>

              {/* One informational row, shown only for applied date limits. */}
              {appliedDateLabel !== "" && (
                <View className="mt-3 rounded-md bg-inputField p-3">
                  <Text
                    accessibilityLabel={`Applied date range: ${appliedDateLabel}`}
                    className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack"
                  >
                    {appliedDateLabel}
                  </Text>
                </View>
              )}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <IncomeLogRow entry={item} onActions={openRowMenu} />
        )}
        ListEmptyComponent={
          <Text className="py-8 text-center font-PlusJakartaSans-Regular text-sm text-primaryGray">
            {hasSearchOrFilters
              ? "No incomes match your search or filters."
              : "No income entries yet."}
          </Text>
        }
      />

      <View
        className="absolute bottom-0 left-0 right-0"
        pointerEvents="box-none"
      >
        <HomeBottomNavigation
          onHome={() => router.dismissTo("/(tabs)/home")}
          onAddExpense={() => router.push("/add-transaction")}
        />
      </View>

      {filterPosition.isOpening && (
        <Pressable
          className="absolute inset-0"
          style={{ zIndex: 20 }}
          accessibilityRole="button"
          accessibilityLabel="Cancel opening income filter"
          onPress={closeFilter}
        />
      )}

      {filterAnchor && (
        <IncomeFilterPanel
          anchor={filterAnchor}
          viewport={viewport}
          bottomClearance={filterBottomClearance}
          value={filters}
          onClose={closeFilter}
          onApply={(nextFilters) => {
            setFilters(nextFilters);
            closeFilter();
          }}
        />
      )}

      {rowMenu && (
        <IncomeActionMenu
          anchor={rowMenu.anchor}
          viewport={viewport}
          bottomClearance={filterBottomClearance}
          onClose={closeRowMenu}
          onAction={handleRowAction}
        />
      )}
    </View>
  );
}
