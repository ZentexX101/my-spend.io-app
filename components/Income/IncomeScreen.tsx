import useReadFetching from "@/hooks/useReadFetching";
import useLogParams from "@/hooks/useLogParams";
// Server-backed Income log; overview range stays independent from log filters.
import TransactionHistoryScreen from "@/components/Transactions/TransactionHistoryScreen";
import IncomeOverview from "@/components/Income/IncomeOverview";
import IncomeLogRow from "@/components/Income/IncomeLogRow";
import DataRegion from "@/components/ui/DataRegion";
import OverviewRangePicker from "@/components/ui/OverviewRangePicker";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useIncomeLog } from "@/hooks/useIncomeData";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
import { incomeRecord } from "@/utils/incomeApi";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { formatIncomeDateRange } from "@/utils/income";
import type { IncomeLogFilters } from "@/types/Income";
import type { IncomeParams } from "@/api/apis/incomeService";
import { useMemo, useState, useCallback } from "react";
import { useRouter } from "expo-router";
export default function IncomeScreen() {
  const formatIncomeAmount = useAccountMoney();
  const router = useRouter();
  const sources = useCatalogOptions("Income", INCOME_SOURCE_OPTIONS);
  const { entries, deleteIncome, loading: initialLoading, error, refetch } = useIncomePreview();
  const fetching = useReadFetching([["incomes", "collection"]]);
  const loading = initialLoading || fetching;
  const [params, setParams] = useLogParams<IncomeParams>({ page: 1 });
  const log = useIncomeLog(params);
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [picker, setPicker] = useState(false);
  const change = useCallback(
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
  const overview = useMemo(() => {
    const rows = entries.filter(
      (row) =>
        (!range.startDate || row.date >= range.startDate) &&
        (!range.endDate || row.date <= range.endDate),
    );
    const dates = rows.map((row) => row.date).sort();
    const start = range.startDate || dates[0] || "";
    const end = range.endDate || dates[dates.length - 1] || "";
    const days =
      start && end
        ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1
        : 0;
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    const groups = new Map<
      string,
      { source: (typeof sources)[number]; amount: number; changePercent: null }
    >();
    rows.forEach((row) => {
      const previous = groups.get(row.source.name);
      if (previous) previous.amount += row.amount;
      else
        groups.set(row.source.name, {
          source: row.source,
          amount: row.amount,
          changePercent: null,
        });
    });
    return {
      periodLabel:
        formatIncomeDateRange({ startDate: start, endDate: end }) ||
        "No income data",
      totalAmount: total,
      averageMonthlyAmount: days ? Number((total / days).toFixed(2)) : 0,
      topSources: [...groups.values()]
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 2),
    };
  }, [entries, range]);
  const add = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "income" },
    });
  const rows = (log.data?.incomes || []).map((row) =>
    incomeRecord(row, sources),
  );
  return (
    <>
      <TransactionHistoryScreen
        entity="Income"
        entries={rows}
        categoryOptions={sources}
        filterEntries={(rows) => rows}
        overview={
          <DataRegion
            loading={loading}
            keepContentWhileLoading
            error={error}
            retry={refetch}
          >
            <IncomeOverview
              loading={loading}
              data={overview}
              formatAmount={formatIncomeAmount}
              onReports={() =>
                router.push({ pathname: "/reports", params: { tab: "income" } })
              }
              onDateRange={() => setPicker(true)}
              onAdd={add}
            />
          </DataRegion>
        }
        renderEntry={(entry, onActions) => (
          <IncomeLogRow entry={entry} onActions={onActions} />
        )}
        onAdd={add}
        onEdit={(id) =>
          router.push({ pathname: "/edit-income", params: { id } })
        }
        onDetails={(id) =>
          router.push({ pathname: "/income-details", params: { id } })
        }
        onDelete={deleteIncome}
        remote={{
          refreshScope: ["incomes", "log", log.request],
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
          onChange: change,
        }}
      />
      {picker && (
        <OverviewRangePicker
          value={range}
          onClose={() => setPicker(false)}
          onApply={(next) => {
            setRange(next);
            setPicker(false);
          }}
        />
      )}
    </>
  );
}
