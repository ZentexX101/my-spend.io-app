import useReadFetching from "@/hooks/useReadFetching";
import DataRegion from "@/components/ui/DataRegion";
import Pagination from "@/components/ui/Pagination";
import usePaginationBack from "@/hooks/usePaginationBack";
import useLogParams from "@/hooks/useLogParams";
import { useAuth } from "@/providers/AuthContexProvider";
import { pageCount } from "@/utils/pagination";
import useScreenRefresh from "@/hooks/useScreenRefresh";
import RecentNotifications from "@/components/Notification/RecentNotifications";
// Figma 234:5693/5799: session reminder statistics, grouped rows and honest empty state.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import IncomeActionMenu, {
  type IncomeRowAction,
} from "@/components/Income/IncomeActionMenu";
import IncomeFilterPanel from "@/components/Income/IncomeFilterPanel";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FilterOptionPicker from "@/components/ui/FilterOptionPicker";
import IncomeIconButton, {
  IncomeIcon,
} from "@/components/Income/IncomeIconButton";
import NotificationRow from "@/components/Notification/NotificationRow";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useNotificationPreview } from "@/hooks/useNotificationPreview";
import useIncomeFilterPosition from "@/hooks/useIncomeFilterPosition";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import type {
  NotificationEntry,
  NotificationSection,
  NotificationSource,
} from "@/types/Notification";
import {
  groupNotificationEntries,
  NOTIFICATION_GROUPS,
  createNotificationFilters,
  filterNotificationEntries,
  getNotificationStats,
  NOTIFICATION_DETAIL_ROUTES,
} from "@/utils/notification";
import { formatIncomeDateRange } from "@/utils/income";
import { exportNotifications } from "@/utils/exportNotifications";
import { Image } from "expo-image";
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

export default function NotificationScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { showInfo, showAlert, showError, isVisible } = useAlertDialog();
  const { entries, owners, changeReminder, loading: initialLoading } = useNotificationPreview();
  const managerFetching = useReadFetching([
    ...["expenses", "products", "loans", "subscriptions"].map(family => [family, "collection"]),
    ...["expenseAlarms", "productAlarms", "loanAlarms", "subscriptionAlarms"].map(family => [family]),
  ]);
  const loading = initialLoading || managerFetching;
  const refresh = useScreenRefresh([
    ...["expenses", "products", "loans", "subscriptions"].map((family) => [
      family,
      "collection",
    ]),
    ...[
      "expenseAlarms",
      "productAlarms",
      "loanAlarms",
      "subscriptionAlarms",
    ].map((family) => [family]),
    ["inbox", "recent"],
    ["inbox", "count"],
  ]);
  const [filters, setFilters] = useState(createNotificationFilters);
  const [overviewRange, setOverviewRange] = useState({
    startDate: "",
    endDate: "",
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [ownerPicker, setOwnerPicker] = useState(false);
  const [rowMenu, setRowMenu] = useState<{
    id: string;
    anchor: LayoutRectangle;
  } | null>(null);
  const exporting = useRef(false);
  const position = useIncomeFilterPosition<
    NotificationEntry,
    NotificationSection
  >(bottom + 96);
  const { rootRef, toolbarRef, listRef, viewport } = position;
  const { schedule: scheduleOverlay, cancel: cancelOverlay } =
    useLayoutSettledCallback<() => void>((action) => action(), viewport.height);
  const reveal = (action: () => void) => {
    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      scheduleOverlay(action);
    } else action();
  };
  useFocusEffect(
    useCallback(
      () => () => {
        cancelOverlay();
        setRowMenu(null);
        setCalendarOpen(false);
        setOwnerPicker(false);
      },
      [cancelOverlay],
    ),
  );
  useEffect(() => {
    setRowMenu(null);
    setCalendarOpen(false);
    setOwnerPicker(false);
  }, [viewport.width, viewport.height]);
  const stats = useMemo(
    () =>
      getNotificationStats(
        filterNotificationEntries(entries, {
          ...createNotificationFilters(),
          ...overviewRange,
        }),
      ),
    [entries, overviewRange],
  );
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<NotificationSource[]>([]);
  const [collapsed, setCollapsed] = useState<NotificationSource[]>([]);
  const { user } = useAuth();
  const scope = JSON.stringify([user?.userId, filters, search]);
  const [paging, setPaging] = useLogParams({ page: 1, scope });
  const page = paging.scope === scope ? paging.page : 1;
  // Complete existing reminder collection: filter/search BEFORE slicing. Retain
  // its established order; no creation timestamp exists in this projection.
  const matches = useMemo(
    () =>
      filterNotificationEntries(entries, filters).filter(
        (row) =>
          !search.trim() ||
          row.title.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [entries, filters, search],
  );
  const totalPages = pageCount(matches.length, 10);
  const setPage = (page: number) => {
    setRowMenu(null);
    position.close();
    setPaging({ page, scope });
  };
  useEffect(() => {
    if (page > totalPages && !loading) setPaging({ page: totalPages, scope });
  }, [page, totalPages, scope, loading, setPaging]);
  usePaginationBack(
    page,
    setPage,
    () => {
      if (rowMenu) {
        setRowMenu(null);
        return true;
      }
      if (position.anchor || position.isOpening) {
        position.close();
        return true;
      }
      return false;
    },
    isVisible || calendarOpen || ownerPicker,
  );
  const previousPage = useRef(page);
  useEffect(() => {
    if (previousPage.current !== page && !loading) {
      previousPage.current = page;
      position.scrollToToolbar();
    }
  }, [page, loading, position]);
  const sections = useMemo(
    () =>
      groupNotificationEntries(
        matches.slice((page - 1) * 10, page * 10),
        "",
        expanded,
        collapsed,
      ),
    [matches, page, expanded, collapsed],
  );
  const hasFilters = Boolean(
    filters.startDate ||
    filters.endDate ||
    filters.categories.length ||
    filters.method !== "Default",
  );
  const dateLabel = formatIncomeDateRange(filters);
  const openEditor = (
    source: NotificationSource,
    parentId: string,
    rowId?: string | null,
  ) => {
    Keyboard.dismiss();
    router.push({
      pathname: "/edit-notification",
      params: { source, parentId, ...(rowId ? { rowId } : {}) },
    });
  };
  const openRow = (entry: NotificationEntry, button: View | null) =>
    reveal(() => {
      button?.measureInWindow((x, y, width, height) =>
        rootRef.current?.measureInWindow((rootX, rootY) => {
          setRowMenu({
            id: entry.id,
            anchor: { x: x - rootX, y: y - rootY, width, height },
          });
        }),
      );
    });
  const rowAction = (action: IncomeRowAction) => {
    const entry = entries.find((item) => item.id === rowMenu?.id);
    setRowMenu(null);
    if (!entry) return;
    if (action === "edit" || action === "manage-alert")
      openEditor(
        entry.source,
        entry.parentId,
        action === "edit" ? entry.rowId : null,
      );
    else if (action === "details")
      router.push({
        pathname: NOTIFICATION_DETAIL_ROUTES[entry.source],
        params: { id: entry.parentId },
      });
    else if (action === "delete")
      showAlert({
        type: "warning",
        presentation: "destructive-confirm",
        title: "Delete this reminder?",
        message:
          "Only this reminder will be removed. The transaction and its other reminders will stay.",
        showCancel: true,
        confirmText: "Delete",
        cancelText: "Cancel",
        onConfirm: async () => {
          try {
            await changeReminder(entry.source, entry.parentId, {
              type: "delete",
              rowId: entry.rowId,
            });
          } catch (error) {
            showError(
              error instanceof Error
                ? error.message
                : "Unable to delete. Please retry.",
            );
          }
        },
      });
  };
  const download = async () => {
    if (exporting.current) return;
    const matching = filterNotificationEntries(entries, filters).filter(
      (entry) =>
        entry.title.toLowerCase().includes(search.trim().toLowerCase()),
    );
    if (!matching.length) {
      showInfo(
        "There are no matching reminders to export.",
        "Export reminders",
      );
      return;
    }
    exporting.current = true;
    Keyboard.dismiss();
    try {
      const result = await exportNotifications(matching);
      if (result === "saved")
        showInfo("The matching reminders were saved as CSV.", "Export saved");
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to export. Please retry.",
      );
    } finally {
      exporting.current = false;
    }
  };
  const pending = (feature: string) =>
    showInfo(
      `${feature} will be connected in a following checkpoint. No reminders have been changed.`,
      feature,
    );
  const add = () => router.push("/add-transaction");
  const toggleGroup = (key: NotificationSource) =>
    setCollapsed((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );

  return (
    <View
      ref={rootRef}
      collapsable={false}
      className="flex-1 bg-white"
      onLayout={position.onRootLayout}
    >
      <IncomePageHeader
        notifications
        title="Notification"
        titleSize="base"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)/home")
        }
      />
      <SectionList<NotificationEntry, NotificationSection>
        ref={listRef}
        refreshControl={refresh.control}
        alwaysBounceVertical
        onLayout={position.onListLayout}
        onContentSizeChange={position.onContentSizeChange}
        onScroll={position.onScroll}
        onMomentumScrollEnd={position.onScrollEnd}
        scrollEventThrottle={16}
        ListFooterComponent={
          <View>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
              busy={loading}
            />
            <View style={{ height: position.extraBottomSpace }} />
          </View>
        }
        sections={loading ? [] : sections}
        keyExtractor={(entry) => entry.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: bottom + 110,
        }}
        ListHeaderComponent={
          <View className="gap-5 pb-3">
            {refresh.feedback}
            <RecentNotifications />
            <View className="gap-3">
              <TransactionOverviewHeader
                entity="Notification"
                periodLabel={
                  formatIncomeDateRange(overviewRange) ||
                  "All session reminders"
                }
                onAdd={add}
                onDateRange={() => reveal(() => setCalendarOpen(true))}
                onReports={() => pending("Notification reports")}
              />
              {!!overviewRange.startDate && (
                <ScalePressable
                  accessibilityRole="button"
                  onPress={() =>
                    setOverviewRange({ startDate: "", endDate: "" })
                  }
                  className="min-h-11 justify-center"
                >
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGreen">
                    Clear overview range · Default schedules have no date
                  </Text>
                </ScalePressable>
              )}
              <View className="gap-1 rounded-xl bg-inputField p-2">
                <TransactionMetricCards
                  loading={loading}
                  valueSize="xs"
                  metrics={[
                    {
                      label: "Total Notification Set",
                      value: String(stats.total),
                      background: "bg-notificationTotalBackground",
                      foreground: "text-notificationTotalText",
                    },
                    {
                      label: "Call Notifications",
                      value: String(stats.call),
                      background: "bg-alertCallBackground",
                      foreground: "text-alertCallText",
                    },
                  ]}
                />
                <TransactionMetricCards
                  loading={loading}
                  valueSize="xs"
                  metrics={[
                    {
                      label: "Message Notifications",
                      value: String(stats.sms),
                      background: "bg-notificationSmsBackground",
                      foreground: "text-notificationSmsText",
                    },
                    {
                      label: "Email Notifications",
                      value: String(stats.email),
                      background: "bg-notificationEmailBackground",
                      foreground: "text-incomeTotalText",
                    },
                  ]}
                />
              </View>
            </View>
            <View>
              <Text className="mb-2 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                Alert &amp; Notifications
              </Text>
              <View
                ref={toolbarRef}
                collapsable={false}
                className="flex-row flex-wrap items-center"
              >
                <View className="min-h-11 min-w-0 flex-1 flex-row items-center gap-1 rounded border border-inputFieldBorder px-2">
                  <IncomeIcon
                    name="search"
                    size={16}
                    className="text-primaryGray"
                  />
                  <TextInput
                    accessibilityLabel="Search reminders by item name"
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
                  label="Filter reminders"
                  onPress={position.open}
                />
                <IncomeIconButton
                  icon="download-outline"
                  label="Export reminders"
                  onPress={download}
                />
                <IncomeIconButton
                  icon="add"
                  tone="solid"
                  label="Add transaction with reminder"
                  onPress={add}
                />
                <IncomeIconButton
                  icon="notifications-outline"
                  tone="solid"
                  label="Manage reminders"
                  onPress={() => reveal(() => setOwnerPicker(true))}
                />
              </View>
              {hasFilters && (
                <View className="mt-2 gap-1 rounded bg-inputField px-3 py-2">
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    {dateLabel || "All dates"} ·{" "}
                    {filters.categories.join(", ") || "All item types"} ·{" "}
                    {filters.method === "Default"
                      ? "All channels"
                      : filters.method}
                  </Text>
                  <ScalePressable
                    accessibilityRole="button"
                    className="min-h-11 justify-center"
                    onPress={() => {
                      setFilters(createNotificationFilters());
                      position.close();
                    }}
                  >
                    <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
                      Reset filters
                    </Text>
                  </ScalePressable>
                </View>
              )}
            </View>
            {loading && <DataRegion loading retry={() => {}} />}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`${section.title}, ${section.total} reminders`}
            accessibilityState={{ expanded: !collapsed.includes(section.key) }}
            onPress={() => toggleGroup(section.key)}
            className="mb-3 min-h-11 flex-row items-center justify-between rounded bg-inputField px-3 web:cursor-pointer"
          >
            {({ pressed }) => (
              <>
                <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                  {section.title}
                </Text>
                <IncomeIcon
                  name={
                    collapsed.includes(section.key)
                      ? "caret-forward"
                      : "caret-down"
                  }
                  size={12}
                  className={pressed ? "text-primaryGreen" : "text-primaryGray"}
                />
              </>
            )}
          </ScalePressable>
        )}
        renderItem={({ item }) => (
          <NotificationRow
            entry={item}
            onActions={(button) => openRow(item, button)}
          />
        )}
        renderSectionFooter={({ section }) =>
          section.total > 4 && !collapsed.includes(section.key) ? (
            <ScalePressable
              accessibilityRole="button"
              onPress={() =>
                setExpanded((current) =>
                  current.includes(section.key)
                    ? current.filter((key) => key !== section.key)
                    : [...current, section.key],
                )
              }
              className="mb-3 min-h-11 items-center justify-center web:cursor-pointer"
            >
              <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
                {expanded.includes(section.key)
                  ? "Show less"
                  : `View all ${NOTIFICATION_GROUPS.find((group) => group.key === section.key)?.label} Alerts`}
              </Text>
            </ScalePressable>
          ) : (
            <View className="h-2" />
          )
        }
        ListEmptyComponent={
          <View className="items-center gap-2 py-10">
            <Image
              source={require("@/assets/illustrations/notification-empty.png")}
              contentFit="contain"
              style={{ width: 48, height: 48 }}
              accessible={false}
            />
            <Text className="text-center font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
              {search.trim() || hasFilters
                ? "No reminders match your search or filters."
                : "You do not have any Alert & Notifications yet"}
            </Text>
          </View>
        }
      />
      <View
        pointerEvents="box-none"
        className="absolute bottom-0 left-0 right-0"
      >
        <HomeBottomNavigation
          onHome={() => router.dismissTo("/(tabs)/home")}
          onAddExpense={add}
        />
      </View>
      {position.isOpening && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel opening reminder filters"
          onPress={position.close}
          className="absolute inset-0"
          style={{ zIndex: 20 }}
        />
      )}
      {position.anchor && (
        <IncomeFilterPanel
          entity="Notification"
          value={filters}
          categoryOptions={NOTIFICATION_GROUPS.map((group) => ({
            id: group.key,
            name: group.label,
          }))}
          methodOptions={[
            { id: "all", label: "All channels", value: "Default" },
            ...["Call", "SMS", "Email"].map((value) => ({
              id: value,
              label: value,
              value,
            })),
          ]}
          anchor={position.anchor}
          viewport={viewport}
          bottomClearance={bottom + 96}
          onClose={position.close}
          onApply={(value) => {
            setFilters(value);
            position.close();
          }}
        />
      )}
      {rowMenu && (
        <IncomeActionMenu
          entity="Notification"
          anchor={rowMenu.anchor}
          viewport={viewport}
          bottomClearance={bottom + 96}
          onClose={() => setRowMenu(null)}
          onAction={rowAction}
        />
      )}
      {calendarOpen && (
        <CalendarDatePicker
          mode="range"
          value={overviewRange}
          maximumDate={null}
          viewportHeight={viewport.height}
          viewportWidth={viewport.width}
          bottomClearance={bottom + 96}
          anchor={{ x: 20, y: 60, width: viewport.width - 40, height: 44 }}
          onClose={() => setCalendarOpen(false)}
          onApply={(range) => {
            setOverviewRange(range);
            setCalendarOpen(false);
          }}
        />
      )}
      {ownerPicker && (
        <FilterOptionPicker
          title="Choose an item to manage alerts"
          options={owners.map((owner) => ({
            id: JSON.stringify([owner.source, owner.id]),
            value: JSON.stringify([owner.source, owner.id]),
            label: `${owner.title} · ${NOTIFICATION_GROUPS.find((group) => group.key === owner.source)?.label}`,
          }))}
          selectedValues={[]}
          multiple={false}
          anchor={{ x: 20, y: 80, width: viewport.width - 40, height: 44 }}
          viewport={viewport}
          bottomClearance={bottom + 96}
          onClose={() => setOwnerPicker(false)}
          onSelect={(value) => {
            const owner = owners.find(
              (item) => JSON.stringify([item.source, item.id]) === value,
            );
            setOwnerPicker(false);
            if (owner) openEditor(owner.source, owner.id);
          }}
        />
      )}
    </View>
  );
}
