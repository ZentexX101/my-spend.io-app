import { useCatalogOptions } from "@/providers/CatalogProvider";
// Composes local Product statistics, nearest reminder and searchable warranty log.
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import ProductLogRow from "@/components/Product/ProductLogRow";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import UpcomingAlertSection, {
  type UpcomingAlertItem,
} from "@/components/Transactions/UpcomingAlertSection";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useProductPreview } from "@/hooks/useProductPreview";
import { getAlertRowTimestamp } from "@/utils/alert";
import { PRODUCT_CATEGORY_OPTIONS as DEFAULT_PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
import { parseDateOnly, toDateOnly } from "@/utils/date";
import { filterProductEntries } from "@/utils/product";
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
  const PRODUCT_CATEGORY_OPTIONS = useCatalogOptions("Product", DEFAULT_PRODUCT_CATEGORY_OPTIONS);
  const router = useRouter();
  const { entries, deleteProduct } = useProductPreview();
  const { showInfo } = useAlertDialog();
  const [today, setToday] = useState(() => toDateOnly(new Date()));

  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );

  const periodStart = `${today.slice(0, 7)}-01`;

  const counts = useMemo(() => {
    const periodEntries = entries.filter(
      (entry) =>
        entry.warrantyStartDate >= periodStart &&
        entry.warrantyStartDate <= today,
    );

    return {
      total: periodEntries.length,
      active: periodEntries.filter(
        (entry) =>
          entry.warrantyStartDate <= today && entry.warrantyEndDate >= today,
      ).length,
    };
  }, [entries, periodStart, today]);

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

  const comingNext = (feature: string) =>
    showInfo(`${feature} will be connected in its next checkpoint.`, feature);

  return (
    <TransactionHistoryScreen
      entity="Product"
      pageTitle="Product Track"
      logTitle="Warranty Product Log"
      entries={entries}
      categoryOptions={PRODUCT_CATEGORY_OPTIONS}
      filterEntries={filterProductEntries}
      overview={
        <>
          <View className="gap-3">
            <TransactionOverviewHeader
              entity="Product"
              title="My Product Overview"
              periodLabel={`${formatPeriodDate(periodStart)} – ${formatPeriodDate(today)}`}
              onReports={() => comingNext("Product reports")}
              onDateRange={() => comingNext("Overview date selection")}
              onAdd={onAdd}
            />

            <View className="rounded-xl bg-inputField p-2">
              <TransactionMetricCards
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
          </View>

          <UpcomingAlertSection
            alerts={upcomingAlerts}
            alertType="product"
            categoryLabel="Products"
            emptyMessage="You don't have any warranty alerts yet."
          />
        </>
      }
      renderEntry={(entry, onActions) => (
        <ProductLogRow
          entry={entry}
          onActions={(anchor) => onActions(entry, anchor)}
        />
      )}
      emptyState={
        <TransactionEmptyState log message="You don't have any products yet." />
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
  );
}
