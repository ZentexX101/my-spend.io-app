import useReadFetching from "@/hooks/useReadFetching";
import useLogParams from "@/hooks/useLogParams";
import { useProductLog } from "@/hooks/useProductData";
import { productRecord, type ProductParams } from "@/api/apis/productService";
import type { IncomeLogFilters } from "@/types/Income";
import DataRegion from "@/components/ui/DataRegion";
import OverviewRangePicker from "@/components/ui/OverviewRangePicker";
import { useCatalogOptions } from "@/providers/CatalogProvider";
// Combines an independently filtered server Log with complete-collection Overview and saved warranty alarms.
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import ProductLogRow from "@/components/Product/ProductLogRow";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import UpcomingAlertSection, {
  type UpcomingAlertItem,
} from "@/components/Transactions/UpcomingAlertSection";
import { useProductPreview } from "@/hooks/useProductPreview";
import { getAlertRowTimestamp } from "@/utils/alert";
import { PRODUCT_CATEGORY_OPTIONS as DEFAULT_PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import { parseDateOnly, toDateOnly } from "@/utils/date";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

function formatPeriodDate(value: string): string {
  return (
    parseDateOnly(value)?.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? ""
  );
}

export default function ProductScreen() {
  const PRODUCT_CATEGORY_OPTIONS = useCatalogOptions(
    "Product",
    DEFAULT_PRODUCT_CATEGORY_OPTIONS,
  );
  const router = useRouter();
  const { entries, deleteProduct, loading: initialLoading, error, refetch } =
    useProductPreview();
  const fetching = useReadFetching([["products", "collection"], ["productAlarms"]]);
  const loading = initialLoading || fetching;
  const [params, setParams] = useLogParams<ProductParams>({ page: 1 });
  const log = useProductLog(params);
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [picker, setPicker] = useState(false);
  const onChange = useCallback(
    (filters: IncomeLogFilters, search: string) =>
      setParams({
        page: 1,
        startDate: filters.startDate,
        endDate: filters.endDate,
        categories: filters.categories.join(","),
        transactionMethods: filters.method,
        searchText: search,
      }),
    [setParams],
  );
  const rows = (log.data?.products || []).map(
    (row) =>
      entries.find((entry) => entry.id === row.productId) ||
      productRecord(row, PRODUCT_CATEGORY_OPTIONS),
  );
  const [today, setToday] = useState(() => toDateOnly(new Date()));

  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );

  const periodStart = range.startDate;

  const counts = useMemo(() => {
    const periodEntries = entries.filter(
      (entry) =>
        (!periodStart || entry.warrantyStartDate >= periodStart) &&
        (!range.endDate || entry.warrantyStartDate <= range.endDate),
    );

    return {
      firstDate:
        periodEntries.map((row) => row.warrantyStartDate).sort()[0] || "",
      lastDate:
        periodEntries
          .map((row) => row.warrantyStartDate)
          .sort()
          .at(-1) || "",
      total: periodEntries.length,
      active: periodEntries.filter((entry) => entry.warrantyEndDate >= today)
        .length,
    };
  }, [entries, periodStart, range.endDate, today]);

  const upcomingAlerts = useMemo<UpcomingAlertItem[]>(
    () =>
      entries.flatMap((entry) => {
        if (entry.alert.kind !== "custom" || !entry.alert.custom) return [];

        return entry.alert.custom.rows.flatMap((row) => {
          const scheduledAt = getAlertRowTimestamp(row);
          if (scheduledAt === null || (!row.call && !row.sms && !row.email))
            return [];

          return [
            {
              id: `${entry.id}:${row.id}`,
              title: entry.name,
              subtitle: entry.shopDetails
                ? `Shop Name: ${entry.shopDetails}`
                : "Warranty reminder",
              scheduledAt,
            },
          ];
        });
      }),
    [entries],
  );

  const onAdd = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "product" },
    });

  return (
    <>
      <TransactionHistoryScreen
        entity="Product"
        pageTitle="Product Track"
        logTitle="Warranty Product Log"
        entries={rows}
        remote={{
          refreshScope: ["products", "log", log.request],
          loading: log.isPending || log.isFetching,
          error: log.error,
          retry: () => {
            void log.refetch();
          },
          page: params.page ?? 1,
          total: log.total,
          pageSize: 10,
          fetching: log.isFetching,
          onPageChange: (page) =>
            setParams((current) => ({ ...current, page })),
          overlayOpen: picker,
          onChange,
        }}
        categoryOptions={PRODUCT_CATEGORY_OPTIONS}
        filterEntries={(rows) => rows}
        overview={
          <>
            <View className="gap-3">
              <TransactionOverviewHeader
                entity="Product"
                title="My Product Overview"
                periodLabel={
                  [
                    formatPeriodDate(range.startDate || counts.firstDate),
                    formatPeriodDate(range.endDate || counts.lastDate),
                  ]
                    .filter(Boolean)
                    .join(" - ") || "No recorded dates"
                }
                onReports={() =>
                  router.push({
                    pathname: "/reports",
                    params: { tab: "product" },
                  })
                }
                onDateRange={() => setPicker(true)}
                onAdd={onAdd}
              />

              <DataRegion
                loading={loading}
                keepContentWhileLoading
                error={error}
                retry={refetch}
              >
                <View className="rounded-xl bg-inputField p-2">
                  <TransactionMetricCards
                    loading={loading}
                    valueSize="xs"
                    badgeRadius="default"
                    metrics={[
                      {
                        label: "Total Product Track",
                        value: String(counts.total).padStart(2, "0"),
                        background: "bg-productCountBackground",
                        foreground: "text-productCountText",
                      },
                      {
                        label: "Warranty Active",
                        value: String(counts.active).padStart(2, "0"),
                        background: "bg-productActiveBackground",
                        foreground: "text-productActiveText",
                      },
                    ]}
                  />
                </View>
              </DataRegion>
            </View>

            <DataRegion loading={loading} error={error} retry={refetch}>
              <UpcomingAlertSection
                alerts={upcomingAlerts}
                alertType="product"
                categoryLabel="Products"
                emptyMessage="You don't have any warranty alerts yet."
              />
            </DataRegion>
          </>
        }
        renderEntry={(entry, onActions) => (
          <ProductLogRow
            entry={entry}
            onActions={(anchor) => onActions(entry, anchor)}
          />
        )}
        emptyState={
          <TransactionEmptyState
            log
            message="You don't have any products yet."
          />
        }
        onAdd={onAdd}
        onEdit={(id) =>
          router.push({ pathname: "/edit-product", params: { id } })
        }
        onDetails={(id) =>
          router.push({ pathname: "/product-details", params: { id } })
        }
        onDelete={deleteProduct}
      />
      {picker && (
        <OverviewRangePicker
          value={range}
          onApply={setRange}
          onClose={() => setPicker(false)}
        />
      )}
    </>
  );
}
