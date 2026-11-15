// Product views derive from the shared session store; the body prepares under a cover.
import ProductCategoryReport from "@/components/Reports/ProductCategoryReport";
import ProductReportList from "@/components/Reports/ProductReportList";
import ReportSkeleton from "@/components/Reports/ReportSkeleton";
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import { useProductPreview } from "@/hooks/useProductPreview";
import { toDateOnly } from "@/utils/date";
import {
  buildProductReportCategories,
  buildProductReportLists,
  buildProductReportSummary,
} from "@/utils/productReports";
import type { ReportRange } from "@/utils/reports";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";

const PARTS = ["summary", "categories", "soon", "oldest", "longest", "donut"];

export default function ProductReportPage({ active }: { active: boolean }) {
  const { entries } = useProductPreview();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  const [categoryRange, setCategoryRange] = useState<ReportRange>("7");
  const [oldestRange, setOldestRange] = useState<ReportRange>("7");
  const [longestRange, setLongestRange] = useState<ReportRange>("7");
  const [layoutReady, setLayoutReady] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const measured = useRef(new Set<string>());
  const markReady = useCallback((part: string) => {
    measured.current.add(part);
    if (PARTS.every((name) => measured.current.has(name))) setLayoutReady(true);
  }, []);
  const onDonutReady = useCallback(() => markReady("donut"), [markReady]);
  const interactive = active && prepared;

  useEffect(() => {
    if (!active) return;
    const refresh = () => setToday(toDateOnly(new Date()));
    refresh();
    const timer = setInterval(refresh, 60000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [active]);

  useEffect(() => {
    if (!active || !layoutReady || prepared) return;
    let second: number | null = null;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setPrepared(true));
    });
    return () => {
      cancelAnimationFrame(first);
      if (second !== null) cancelAnimationFrame(second);
    };
  }, [active, layoutReady, prepared]);

  const summary = useMemo(
    () => buildProductReportSummary(entries, today),
    [entries, today],
  );
  const categories = useMemo(
    () => buildProductReportCategories(entries, categoryRange, today),
    [entries, categoryRange, today],
  );
  const lists = useMemo(
    () => buildProductReportLists(entries, today, oldestRange, longestRange),
    [entries, today, oldestRange, longestRange],
  );
  const sections = [
    <View key="summary" className="gap-2 rounded-lg bg-inputField p-2">
      <TransactionMetricCards
        badgeRadius="default"
        metrics={[
          {
            label: "Total Product Track",
            value: summary.total ? String(summary.total) : "N/A",
            background: "bg-lightPrimaryGreen",
            foreground: "text-primaryGreen",
          },
          {
            label: "Total Products Categories",
            value: summary.categories ? String(summary.categories) : "N/A",
            background: "bg-destructiveLight",
            foreground: "text-validationError",
          },
        ]}
      />
      <View className="gap-3 rounded-lg border border-inputFieldBorder bg-white p-2">
        <View className="self-start rounded bg-incomeAverageBackground px-2 py-1">
          <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-incomeAverageText">
            Most Tracked Category
          </Text>
        </View>
        <View className="min-h-6 flex-row items-center gap-2">
          {summary.topCategory && (
            <ProductCategoryIcon category={summary.topCategory} />
          )}
          <Text className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
            {summary.topCategory?.name ?? "N/A"}
          </Text>
        </View>
      </View>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        Summary includes all tracked products. Periods use warranty start dates.
      </Text>
    </View>,
    <ProductCategoryReport
      key="categories"
      rows={categories}
      range={categoryRange}
      active={interactive}
      preparing={!prepared}
      onChange={setCategoryRange}
      onReady={onDonutReady}
    />,
    <ProductReportList
      key="soon"
      kind="soon"
      entries={lists.soon}
      today={today}
      active={interactive}
    />,
    <ProductReportList
      key="oldest"
      kind="oldest"
      entries={lists.oldest}
      today={today}
      active={interactive}
      range={oldestRange}
      onRangeChange={setOldestRange}
    />,
    <ProductReportList
      key="longest"
      kind="longest"
      entries={lists.longest}
      today={today}
      active={interactive}
      range={longestRange}
      onRangeChange={setLongestRange}
    />,
  ];
  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        style={{ opacity: prepared ? 1 : 0 }}
        pointerEvents={prepared ? "auto" : "none"}
        accessibilityElementsHidden={!prepared}
        importantForAccessibility={prepared ? "auto" : "no-hide-descendants"}
        scrollEnabled={prepared}
        removeClippedSubviews={false}
        nestedScrollEnabled
        directionalLockEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      >
        {sections.map((section) => (
          <View
            key={section.key}
            onLayout={() => markReady(String(section.key))}
          >
            {section}
          </View>
        ))}
      </ScrollView>
      {!prepared && (
        <View className="absolute inset-0 bg-white">
          <ReportSkeleton active={active} />
        </View>
      )}
    </View>
  );
}
