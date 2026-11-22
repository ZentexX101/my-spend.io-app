import type { QueryKey } from "@tanstack/react-query";
import useScreenRefresh from "@/hooks/useScreenRefresh";
import DataRegion from "@/components/ui/DataRegion";
import useLogExport from "@/hooks/useLogExport";
import LoadingDots from "@/components/ui/LoadingDots";
import Pagination from "@/components/ui/Pagination";
import usePaginationBack from "@/hooks/usePaginationBack";
import { useAuth } from "@/providers/AuthContexProvider";
import { pageCount, LOG_PAGE_SIZE } from "@/utils/pagination";
import { getErrorMessage } from "@/utils/errrorHandler";
// Shared history shell: search, filters and row actions; feature adapters own the data.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomeFilterPanel from "@/components/Income/IncomeFilterPanel";
import IncomeIconButton, {
  IncomeIcon,
} from "@/components/Income/IncomeIconButton";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import IncomeActionMenu, {
  type IncomeRowAction,
} from "@/components/Income/IncomeActionMenu";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import useIncomeFilterPosition from "@/hooks/useIncomeFilterPosition";
import type { IncomeLogFilters } from "@/types/Income";
import { INITIAL_INCOME_LOG_FILTERS } from "@/utils/constants/income";
import { formatIncomeDateRange } from "@/utils/income";
import type { NotificationSource } from "@/types/Notification";
import type { TransactionType } from "@/types/Transaction";
import { canManageTransactionAlerts } from "@/utils/alert";
import { useFocusEffect, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type ReactElement,
} from "react";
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

export interface TransactionLogSection<T> {
  key: string;
  title?: string;
  data: T[];
  count?: number;
}

interface TransactionHistoryProps<T extends { id: string }> {
  entity: "Income" | "Expense" | "Product" | "Subscription" | "Loan";
  entries: T[];
  overview:
    | ReactNode
    | ((onActions: (entry: T, anchor: LayoutRectangle) => void) => ReactNode);
  initialFilters?: Partial<IncomeLogFilters>;
  categoryOptions?: { id: string; name: string }[];
  filterEntries: (
    entries: T[],
    filters: IncomeLogFilters,
    search: string,
  ) => T[];
  renderEntry: (
    entry: T,
    onActions: (entry: T, anchor: LayoutRectangle) => void,
  ) => ReactElement;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDetails: (id: string) => void;
  onDelete?: (id: string) => void | Promise<void>;
  remote?: {
    refreshScope?: QueryKey;
    refreshScopes?: QueryKey[];
    loading: boolean;
    error: unknown;
    retry: () => void;
    page?: number;
    total?: number;
    pageSize?: number;
    fetching?: boolean;
    onPageChange?: (page: number) => void;
    overlayOpen?: boolean;
    filterLocally?: boolean;
    onChange: (filters: IncomeLogFilters, search: string) => void;
  };
  onManageAlert?: (id: string) => void;
  canManageAlert?: (entry: T) => boolean;
  onSchedule?: (id: string) => void;
  groupEntries?: (entries: T[]) => TransactionLogSection<T>[];
  renderGroupHeader?: (section: TransactionLogSection<T>) => ReactElement;
  emptyState?: ReactElement;
  pageTitle?: string;
  logTitle?: string;
}
export default function TransactionHistoryScreen<T extends { id: string }>({
  entity,
  entries,
  overview,
  categoryOptions,
  initialFilters,
  filterEntries,
  renderEntry,
  onAdd,
  onEdit,
  onDetails,
  onDelete,
  onManageAlert,
  canManageAlert,
  onSchedule,
  groupEntries,
  renderGroupHeader,
  emptyState,
  pageTitle,
  logTitle,
  remote,
}: TransactionHistoryProps<T>) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { showInfo, showAlert, isVisible } = useAlertDialog();
  const { user } = useAuth();
  const [rowMenu, setRowMenu] = useState<{
    id: string;
    anchor: LayoutRectangle;
  } | null>(null);
  const menuRequestRef = useRef(0);
  const selectedEntry = entries.find((entry) => entry.id === rowMenu?.id);
  const canManageSelectedAlert =
    entity !== "Income" &&
    Boolean(
      selectedEntry &&
      (canManageAlert?.(selectedEntry) ??
        canManageTransactionAlerts(entity.toLowerCase() as TransactionType)),
    );
  const family = {
    Income: "incomes",
    Expense: "expenses",
    Product: "products",
    Subscription: "subscriptions",
    Loan: "loans",
  }[entity];
  const refresh = useScreenRefresh([
    [family, "collection"],
    ...(remote?.refreshScope ? [remote.refreshScope] : []),
    ...(remote?.refreshScopes ?? []),
    ...(entity === "Income" ? [] : [[entity.toLowerCase() + "Alarms"]]),
  ]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<IncomeLogFilters>(() => ({
    ...INITIAL_INCOME_LOG_FILTERS,
    categories: [],
    ...initialFilters,
  }));

  const onRemoteChange = remote?.onChange;
  const csvExport = useLogExport(entity, filters, search);
  const sentFilters = useRef("");
  useEffect(() => {
    if (!onRemoteChange) return;
    const signature = JSON.stringify([user?.userId, filters, search]);
    if (sentFilters.current === signature) return;
    const send = () => {
      sentFilters.current = signature;
      onRemoteChange(filters, search);
    };
    if (!sentFilters.current) {
      send();
      return;
    }
    const timer = setTimeout(send, 200);
    return () => clearTimeout(timer);
  }, [filters, search, onRemoteChange, user?.userId]);
  // Reserve the tab bar and floating logo's overhang.
  const filterBottomClearance = bottom + TAB_BAR_HEIGHT + 24;
  const filterPosition = useIncomeFilterPosition<T, TransactionLogSection<T>>(
    filterBottomClearance,
  );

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

  const closeRowMenu = useCallback(() => {
    menuRequestRef.current += 1;
    setRowMenu(null);
  }, []);
  useFocusEffect(useCallback(() => () => closeRowMenu(), [closeRowMenu]));
  useEffect(
    () => closeRowMenu(),
    [viewport.width, viewport.height, closeRowMenu],
  );

  const openRowMenu = (entry: T, windowAnchor: LayoutRectangle) => {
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
      onEdit(id);
    } else if (action === "details") {
      onDetails(id);
    } else if (action === "manage-alert") {
      if (!canManageSelectedAlert) return;
      if (onManageAlert) onManageAlert(id);
      else
        router.push({
          pathname: "/edit-notification",
          params: {
            source: entity.toLowerCase() as NotificationSource,
            parentId: id,
          },
        });
    } else if (action === "schedule") {
      if (onSchedule) onSchedule(id);
      else comingNext(`${entity} schedule`);
    } else if (!onDelete) {
      comingNext(`${entity} deletion`);
    } else {
      showAlert({
        type: "warning",
        presentation: "destructive-confirm",
        title: `Are you sure you want to delete this ${entity} Entry?`,
        message: "This action cannot be undone.",
        showCancel: true,
        cancelText: "Cancel",
        confirmText: "Delete",
        onConfirm: () => {
          void Promise.resolve()
            .then(() => onDelete(id))
            .catch((error) =>
              showAlert({
                type: "error",
                title: "Unable to delete",
                message: getErrorMessage(error),
              }),
            );
        },
      });
    }
  };

  const comingNext = (feature: string) => {
    showInfo(`${feature} will be connected in its next checkpoint.`, feature);
  };

  const local = !remote || remote.filterLocally;
  const results = useMemo(
    () => (local ? filterEntries(entries, filters, search) : entries),
    [local, entries, filterEntries, filters, search],
  );
  const scope = JSON.stringify([user?.userId, filters, search]);
  const [localPage, setLocalPage] = useState({ scope, page: 1 });
  const page = local
    ? localPage.scope === scope
      ? localPage.page
      : 1
    : (remote.page ?? 1);
  const size = remote?.pageSize ?? LOG_PAGE_SIZE;
  const totalPages = pageCount(
    local ? results.length : (remote.total ?? 0),
    size,
  );
  const changePage = (next: number) => {
    closeRowMenu();
    closeFilter();
    if (local) setLocalPage({ scope, page: next });
    else remote.onPageChange?.(next);
  };
  usePaginationBack(
    page,
    changePage,
    () => {
      if (rowMenu) {
        closeRowMenu();
        return true;
      }
      if (filterAnchor || filterPosition.isOpening) {
        closeFilter();
        return true;
      }
      return false;
    },
    isVisible || !!remote?.overlayOpen,
  );
  useEffect(() => {
    if (!remote?.loading && !remote?.error && page > totalPages) {
      if (local) setLocalPage({ scope, page: totalPages });
      else remote?.onPageChange?.(totalPages);
    }
  }, [page, totalPages, local, scope, remote]);
  const logTop = useRef(0);
  const scrolledPage = useRef(page);
  useEffect(() => {
    if (page === scrolledPage.current || remote?.loading || remote?.error)
      return;
    scrolledPage.current = page;
    listRef.current
      ?.getScrollResponder()
      ?.scrollTo({ y: logTop.current, animated: false });
  }, [page, remote?.loading, remote?.error, listRef]);
  const sections = useMemo<TransactionLogSection<T>[]>(() => {
    const pageRows = local
      ? results.slice((page - 1) * size, page * size)
      : results;

    if (groupEntries) return groupEntries(pageRows);
    // Other features retain one result section, without month headings.
    // Empty sections allow ListEmptyComponent to display correctly.
    return pageRows.length > 0
      ? [{ key: "transaction-log", data: pageRows }]
      : [];
  }, [results, local, page, size, groupEntries]);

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
        notifications
        title={pageTitle ?? `My ${entity}`}
        titleSize="base"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)/home")
        }
      />

      <SectionList<T, TransactionLogSection<T>>
        ref={listRef}
        refreshControl={refresh.control}
        alwaysBounceVertical
        sections={remote?.loading ? [] : sections}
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
          <View>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={changePage}
              busy={remote?.fetching ?? remote?.loading}
            />
            <View style={{ height: filterPosition.extraBottomSpace }} />
          </View>
        }
        ListHeaderComponent={
          <View className="gap-5 pb-3">
            {refresh.feedback}
            {typeof overview === "function" ? overview(openRowMenu) : overview}

            {remote && (
              <DataRegion
                loading={remote.loading}
                error={remote.error}
                retry={remote.retry}
              />
            )}
            <View
              onLayout={(event) => {
                logTop.current = event.nativeEvent.layout.y;
              }}
            >
              <Text className="mb-2 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                {logTitle ?? `${entity} Log`}
              </Text>

              <View
                ref={toolbarRef}
                collapsable={false}
                className="flex-row items-center gap-2"
              >
                <View className="min-h-11 min-w-0 flex-1 flex-row items-center gap-2 rounded border border-inputFieldBorder px-2">
                  <IncomeIcon
                    name="search"
                    size={16}
                    className="text-primaryGray"
                  />
                  <TextInput
                    accessibilityLabel={`Search ${entity.toLowerCase()}`}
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
                  label={`Filter ${entity.toLowerCase()} log`}
                  onPress={openFilter}
                />
                {csvExport.busy ? (
                  <View
                    className="h-11 w-11 items-center justify-center"
                    accessibilityState={{ busy: true }}
                  >
                    <LoadingDots
                      label={`Exporting ${entity.toLowerCase()} log`}
                      height={44}
                    />
                  </View>
                ) : (
                  <IncomeIconButton
                    icon="download-outline"
                    label={`Download ${entity.toLowerCase()} log`}
                    onPress={() => void csvExport.run()}
                  />
                )}
                <IncomeIconButton
                  icon="add"
                  label={`Add ${entity.toLowerCase()}`}
                  tone="solid"
                  onPress={onAdd}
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
        renderItem={({ item }) => renderEntry(item, openRowMenu)}
        renderSectionHeader={
          renderGroupHeader
            ? ({ section }) => renderGroupHeader(section)
            : undefined
        }
        ListEmptyComponent={
          remote?.loading || remote?.error ? null : !hasSearchOrFilters &&
            emptyState ? (
            emptyState
          ) : (
            <Text className="py-8 text-center font-PlusJakartaSans-Regular text-sm text-primaryGray">
              {hasSearchOrFilters
                ? `No ${entity.toLowerCase()} entries match your search or filters.`
                : `No ${entity.toLowerCase()} entries yet.`}
            </Text>
          )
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
          accessibilityLabel={`Cancel opening ${entity.toLowerCase()} filter`}
          onPress={closeFilter}
        />
      )}

      {filterAnchor && (
        <IncomeFilterPanel
          entity={entity}
          categoryOptions={categoryOptions}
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
          entity={entity}
          canManageAlert={canManageSelectedAlert}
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
