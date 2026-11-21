import useScreenRefresh from "@/hooks/useScreenRefresh";
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
// Dedicated server reports with independent ranges and region-only loading; chart internals stay presentational.
import RemoteReport from "./RemoteReport";
import {
  periods,
  products,
  summary as parseSummary,
} from "@/api/apis/reportService";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";

import { toDateOnly } from "@/utils/date";
import type { ReportRange } from "@/utils/reports";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";

import ReportCountBreakdown from "./ReportCountBreakdown";
import ProductReportList from "./ProductReportList";
export default function ProductReportPage({ active }: { active: boolean }) {
  const refresh = useScreenRefresh([{ queryKey: ["reports"], exact: false }], active);
  const [range, setRange] = useState<ReportRange>("7");
  return (
    <ScrollView
      refreshControl={refresh.control}
      alwaysBounceVertical
      className="flex-1"
      nestedScrollEnabled
      directionalLockEnabled
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
    >
      {refresh.feedback}
      <RemoteReport
        path="/meta-for-products/products-summary"
        active={active}
        parse={(v) => {
          const d = v as Record<string, unknown>;
          const s = parseSummary(v, ["totalProducts", "totalCategories"]);
          if (typeof d.topCategoryName !== "string")
            throw Error("Invalid top category.");
          return {
            totalProducts: s.totalProducts,
            totalCategories: s.totalCategories,
            topCategoryName: d.topCategoryName,
          };
        }}
      >
        {(s) => (
          <View className="gap-2 rounded-lg bg-inputField p-2">
            <TransactionMetricCards
              metrics={[
                {
                  label: "Total Product Track",
                  value: String(s.totalProducts),
                  background: "bg-lightPrimaryGreen",
                  foreground: "text-primaryGreen",
                },
                {
                  label: "Total Products Categories",
                  value: String(s.totalCategories),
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
                {s.totalProducts > 0 && (
                  <ProductCategoryIcon
                    category={
                      PRODUCT_CATEGORY_OPTIONS.find(
                        (c) => c.name === s.topCategoryName,
                      ) || { id: s.topCategoryName, name: s.topCategoryName }
                    }
                  />
                )}
                <Text className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
                  {s.topCategoryName}
                </Text>
              </View>
            </View>
          </View>
        )}
      </RemoteReport>
      <RemoteReport
        filter={{
          title: "Products Categories",
          value: range,
          onChange: setRange,
        }}
        path="/meta-for-products/category-chart"
        params={{ days: range }}
        parse={periods}
        active={active}
        height={340}
      >
        {(sections) => (
          <>
            {sections.map((section) => (
              <ReportCountBreakdown
                key={section.label}
                title={
                  section.label
                    ? "Products Categories - " + section.label
                    : "Products Categories"
                }
                rows={section.rows}
                range={range}
                active={active}
                preparing={false}
                onChange={setRange}
                onReady={() => {}}
              />
            ))}
          </>
        )}
      </RemoteReport>
      {(
        [
          ["soon", "expired-soon-products"],
          ["oldest", "oldest-products"],
          ["longest", "longest-warranty-products"],
        ] as const
      ).map(([kind, endpoint]) => (
        <RemoteReport
          key={kind}
          path={"/meta-for-products/" + endpoint}
          parse={products}
          active={active}
        >
          {(entries) => (
            <ProductReportList
              kind={kind}
              entries={entries}
              active={active}
              today={toDateOnly(new Date())}
            />
          )}
        </RemoteReport>
      ))}
    </ScrollView>
  );
}
