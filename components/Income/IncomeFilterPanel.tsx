import { useCatalogOptions } from "@/providers/CatalogProvider";
// Coordinates draft Income filters and their calendar/category popups.
import CommonButton from "@/components/CommonButton";
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FilterOptionPicker from "@/components/ui/FilterOptionPicker";
import ScalePressable from "@/components/ui/ScalePressable";
import type { IncomeLogFilters } from "@/types/Income";
import {
  createResetIncomeFilters,
  INCOME_FILTER_EDGE_GAP,
  INCOME_FILTER_PANEL_GAP,
  INCOME_FILTER_PANEL_HEIGHT,
} from "@/utils/constants/income";
import {
  INCOME_SOURCE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from "@/utils/constants/transaction";
import { parseDateOnly } from "@/utils/date";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";

type ActivePicker = "dates" | "categories" | "method" | null;

interface IncomeFilterPanelProps {
  entity?:
    | "Income"
    | "Expense"
    | "Product"
    | "Subscription"
    | "Loan"
    | "Notification";
  categoryOptions?: { id: string; name: string }[];
  anchor: LayoutRectangle;
  viewport: { width: number; height: number };
  bottomClearance: number;
  value: IncomeLogFilters;
  onClose: () => void;
  onApply: (filters: IncomeLogFilters) => void;
  methodOptions?: { id: string; label: string; value: string }[];
}

function formatFilterDate(value: string): string {
  return (
    parseDateOnly(value)?.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? ""
  );
}

export default function IncomeFilterPanel({
  entity = "Income",
  categoryOptions,
  anchor,
  viewport,
  bottomClearance,
  value,
  onClose,
  onApply,
  methodOptions,
}: IncomeFilterPanelProps) {
  const sources = useCatalogOptions("Income", INCOME_SOURCE_OPTIONS);
  const methods = useCatalogOptions("Transaction", PAYMENT_METHOD_OPTIONS);
// UI adapter: the selector does not depend on source icons or API details.
const CATEGORY_OPTIONS = sources.map((source) => ({
  id: source.id,
  label: source.name,
  value: source.name,
}));

const METHOD_OPTIONS = [
  { id: "default", label: "Default", value: "Default" },
  ...methods.map((method) => ({
    id: method.id,
    label: method.name,
    value: method.name,
  })),
];


  const resolvedMethods = methodOptions ?? METHOD_OPTIONS;
  const categories = categoryOptions
    ? categoryOptions.map((item) => ({
        id: item.id,
        label: item.name,
        value: item.name,
      }))
    : CATEGORY_OPTIONS;
  const [draft, setDraft] = useState<IncomeLogFilters>(() => ({
    ...value,
    categories: [...value.categories],
  }));
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const pickerOpen = activePicker !== null;

  useEffect(() => {
    // A child popup handles Back first while it is open.
    if (pickerOpen) return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onClose();
        return true;
      },
    );

    return () => subscription.remove();
  }, [pickerOpen, onClose]);

  const top = anchor.y + anchor.height + INCOME_FILTER_PANEL_GAP;
  const height = Math.max(
    0,
    Math.min(
      INCOME_FILTER_PANEL_HEIGHT,
      viewport.height - bottomClearance - INCOME_FILTER_EDGE_GAP - top,
    ),
  );
  const width = Math.max(0, Math.min(anchor.width, viewport.width - 32));
  const left = Math.max(16, Math.min(anchor.x, viewport.width - width - 16));
  const popupAnchor = { x: left, y: top, width, height };

  const dateLabel =
    draft.startDate || draft.endDate
      ? `${formatFilterDate(draft.startDate) || "Any"} – ${
          formatFilterDate(draft.endDate) || "Any"
        }`
      : "All dates";

  const toggleCategory = (name: string) => {
    setDraft((current) => ({
      ...current,
      categories: current.categories.includes(name)
        ? current.categories.filter((category) => category !== name)
        : [...current.categories, name],
    }));
  };

  return (
    <View className="absolute inset-0" style={{ zIndex: 20 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close ${entity.toLowerCase()} filter without applying changes`}
        accessible={!pickerOpen}
        disabled={pickerOpen}
        onPress={onClose}
        className="absolute inset-0"
      />

      <View
        pointerEvents={pickerOpen ? "none" : "auto"}
        accessibilityViewIsModal={!pickerOpen}
        accessibilityElementsHidden={pickerOpen}
        importantForAccessibility={pickerOpen ? "no-hide-descendants" : "auto"}
        className="absolute gap-3 rounded-md border border-inputFieldBorder bg-white px-3 py-4 shadow-xl"
        style={{ left, top, width, height }}
      >
        <View className="flex-row items-center justify-between">
          <Text
            accessibilityRole="header"
            className="font-PlusJakartaSans-medium-500 text-base text-primaryBlack"
          >
            Filter
          </Text>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`Close ${entity.toLowerCase()} filter`}
            className="h-11 w-11 items-center justify-center web:cursor-pointer"
            onPress={onClose}
          >
            {({ pressed }) => (
              <IncomeIcon
                name="close"
                size={24}
                className={pressed ? "text-primaryGreen" : "text-primaryBlack"}
              />
            )}
          </ScalePressable>
        </View>

        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8 }}
        >
          <View className="flex-row items-center gap-2">
            <Text className="w-[76px] font-PlusJakartaSans-Regular text-xs text-primaryBlack">
              Date Range:
            </Text>

            <ScalePressable
              wrapperStyle={{ flex: 1, minWidth: 0 }}
              accessibilityRole="button"
              accessibilityLabel={`Date range: ${dateLabel}`}
              accessibilityState={{ expanded: activePicker === "dates" }}
              onPress={() => setActivePicker("dates")}
              className="min-h-11 flex-row items-center gap-2 rounded border border-inputFieldBorder px-2 web:cursor-pointer"
            >
              {({ pressed }) => (
                <>
                  <IncomeIcon
                    name="calendar-outline"
                    size={16}
                    className={
                      pressed ? "text-primaryGreen" : "text-primaryGray"
                    }
                  />
                  <Text className="min-w-0 flex-1 font-PlusJakartaSans-Regular text-[10px] text-primaryBlack">
                    {dateLabel}
                  </Text>
                  <IncomeIcon
                    name="chevron-down"
                    size={12}
                    className={
                      pressed ? "text-primaryGreen" : "text-primaryGray"
                    }
                  />
                </>
              )}
            </ScalePressable>
          </View>

          <View className="flex-row items-center gap-2">
            <Text className="w-[76px] font-PlusJakartaSans-Regular text-xs text-primaryBlack">
              {entity === "Notification"
                ? "Item Type:"
                : entity === "Loan"
                  ? "Loan Type:"
                  : "Category:"}
            </Text>

            <View className="min-w-0 flex-1 flex-row items-center">
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={`Select ${entity.toLowerCase()} categories`}
                accessibilityState={{
                  expanded: activePicker === "categories",
                }}
                onPress={() => setActivePicker("categories")}
                className="h-11 w-11 items-center justify-center web:cursor-pointer"
              >
                {({ pressed }) => (
                  <View className="rounded border border-inputFieldBorder p-1">
                    <IncomeIcon
                      name="add"
                      size={18}
                      className={
                        pressed ? "text-primaryGreen" : "text-primaryBlack"
                      }
                    />
                  </View>
                )}
              </ScalePressable>

              <ScrollView
                horizontal
                style={{ flex: 1 }}
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ alignItems: "center", gap: 8 }}
              >
                {draft.categories.length === 0 ? (
                  <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                    {entity === "Notification"
                      ? "All item types"
                      : entity === "Loan"
                        ? "All loan types"
                        : "All categories"}
                  </Text>
                ) : (
                  draft.categories.map((name) => (
                    <ScalePressable
                      key={name}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${name} filter`}
                      onPress={() => toggleCategory(name)}
                      className="min-h-11 flex-row items-center gap-1 rounded bg-inputField px-2 web:cursor-pointer"
                    >
                      {({ pressed }) => (
                        <>
                          <IncomeIcon
                            name="close"
                            size={14}
                            className={
                              pressed ? "text-primaryGreen" : "text-primaryGray"
                            }
                          />
                          <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                            {name}
                          </Text>
                        </>
                      )}
                    </ScalePressable>
                  ))
                )}
              </ScrollView>
            </View>
          </View>

          {entity !== "Loan" && (
            <View className="flex-row items-center gap-2">
              <Text className="w-[76px] font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                {entity === "Notification" ? "Channel:" : "Trans Mthod:"}
              </Text>

              <ScalePressable
                wrapperStyle={{ flex: 1, minWidth: 0 }}
                accessibilityRole="button"
                accessibilityLabel={`${entity === "Notification" ? "Channel" : "Payment method"}: ${draft.method}`}
                accessibilityState={{ expanded: activePicker === "method" }}
                onPress={() => setActivePicker("method")}
                className="min-h-11 flex-row items-center justify-between gap-2 rounded border border-inputFieldBorder px-2 web:cursor-pointer"
              >
                {({ pressed }) => (
                  <>
                    <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                      {draft.method}
                    </Text>
                    <IncomeIcon
                      name="chevron-down"
                      size={12}
                      className={
                        pressed ? "text-primaryGreen" : "text-primaryGray"
                      }
                    />
                  </>
                )}
              </ScalePressable>
            </View>
          )}
        </ScrollView>

        <View className="flex-row items-center gap-4">
          <ScalePressable
            accessibilityRole="button"
            onPress={() => setDraft(createResetIncomeFilters())}
            className="min-h-11 flex-row items-center gap-2 rounded border border-inputFieldBorder bg-lightPrimaryGreen px-3 web:cursor-pointer"
          >
            <IncomeIcon
              name="refresh-outline"
              size={16}
              className="text-primaryGreen"
            />
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
              Reset All
            </Text>
          </ScalePressable>

          <View className="w-[85px]">
            <CommonButton
              size="compact"
              buttonText="Filter"
              leadingIcon={
                <IncomeIcon name="search" size={16} className="text-white" />
              }
              onPressFunc={() =>
                onApply({
                  ...draft,
                  categories: [...draft.categories],
                })
              }
            />
          </View>
        </View>
      </View>

      {activePicker === "dates" && (
        <CalendarDatePicker
          mode="range"
          maximumDate={
            entity === "Loan" || entity === "Notification" ? null : undefined
          }
          anchor={popupAnchor}
          viewportHeight={viewport.height}
          viewportWidth={viewport.width}
          bottomClearance={bottomClearance}
          value={{
            startDate: draft.startDate,
            endDate: draft.endDate,
          }}
          onClose={() => setActivePicker(null)}
          onApply={(dates) => setDraft((current) => ({ ...current, ...dates }))}
        />
      )}

      {activePicker === "categories" && (
        <FilterOptionPicker
          title={
            entity === "Notification"
              ? "Item Types"
              : entity === "Loan"
                ? "All Loan Types"
                : "All Categories"
          }
          options={categories}
          selectedValues={draft.categories}
          anchor={popupAnchor}
          viewport={viewport}
          bottomClearance={bottomClearance}
          onSelect={toggleCategory}
          onClose={() => setActivePicker(null)}
        />
      )}

      {activePicker === "method" && (
        <FilterOptionPicker
          title={
            entity === "Notification"
              ? "Notification Channels"
              : "All Payment Methods"
          }
          options={resolvedMethods}
          selectedValues={[draft.method]}
          multiple={false}
          anchor={popupAnchor}
          viewport={viewport}
          bottomClearance={bottomClearance}
          onSelect={(method) => {
            setDraft((current) => ({ ...current, method }));
            setActivePicker(null);
          }}
          onClose={() => setActivePicker(null)}
        />
      )}
    </View>
  );
}
