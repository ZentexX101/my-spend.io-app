import LoadingPulse from "@/components/ui/LoadingPulse";
import useReadFetching from "@/hooks/useReadFetching";
import DataRegion from "@/components/ui/DataRegion";
// Composes the shared history shell with Loan-specific progress cards and type groups.
import LoanCard from "@/components/Loan/LoanCard";
import LoanScheduleSheet from "@/components/Loan/LoanScheduleSheet";
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import TransactionHistoryScreen, {
  type TransactionLogSection,
} from "@/components/Transactions/TransactionHistoryScreen";
import TransactionMetricCards from "@/components/Transactions/TransactionMetricCards";
import TransactionOverviewHeader from "@/components/Transactions/TransactionOverviewHeader";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import type { LoanEntry, LoanType } from "@/types/Loan";
import { LOAN_TYPE_OPTIONS } from "@/utils/constants/loan";
import { toDateOnly } from "@/utils/date";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import {
  buildLoanOverview,
  filterLoanEntries,
  groupLoanEntries,
} from "@/utils/loan";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Text, View } from "react-native";

const onLogChange = () => {};
export default function LoanScreen() {
  const formatIncomeAmount = useAccountMoney();
  const router = useRouter();
  const { entries, deleteLoan, loading: initialLoading, error, refetch } = useLoanPreview();
  const fetching = useReadFetching([["loans", "collection"], ["loanAlarms"]]);
  const loading = initialLoading || fetching;
  const { showInfo } = useAlertDialog();
  const [today, setToday] = useState(() => toDateOnly(new Date()));
  const [collapsed, setCollapsed] = useState<LoanType[]>([]);
  const [scheduleId, setScheduleId] = useState<string | null>(null);
  const scheduleEntry = entries.find((entry) => entry.id === scheduleId);
  useFocusEffect(
    useCallback(() => {
      setToday(toDateOnly(new Date()));
    }, []),
  );
  // Website derived stats use all saved principals; existing Log filters do not redefine Overview.
  const stats = useMemo(
    () => buildLoanOverview(entries, today),
    [entries, today],
  );
  const add = () =>
    router.push({
      pathname: "/add-transaction",
      params: { initialType: "loan" },
    });
  const comingNext = (name: string) =>
    showInfo(
      `${name} will be connected in its next checkpoint. No records have been changed.`,
      name,
    );
  const groupEntries = useCallback(
    (results: LoanEntry[]): TransactionLogSection<LoanEntry>[] =>
      groupLoanEntries(results, collapsed),
    [collapsed],
  );

  return (
    <>
      <TransactionHistoryScreen
        entity="Loan"
        pageTitle="Loan Track"
        logTitle="Bank Loan Log"
        entries={entries}
        remote={{
          filterLocally: true,
          loading,
          error: !entries.length ? error : undefined,
          retry: refetch,
          onChange: onLogChange,
        }}
        categoryOptions={LOAN_TYPE_OPTIONS}
        filterEntries={filterLoanEntries}
        groupEntries={groupEntries}
        renderGroupHeader={(section) => {
          const key = section.key as LoanType;
          const isCollapsed = collapsed.includes(key);
          return (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={`${section.title}, ${section.count} loans`}
              accessibilityState={{ expanded: !isCollapsed }}
              onPress={() =>
                setCollapsed((current) =>
                  current.includes(key)
                    ? current.filter((item) => item !== key)
                    : [...current, key],
                )
              }
              className="mb-2 mt-2 min-h-11 flex-row items-center justify-between rounded bg-inputField px-2 web:cursor-pointer"
            >
              {({ pressed }) => (
                <>
                  <Text className="min-w-0 flex-1 font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                    {section.title}
                  </Text>
                  <IncomeIcon
                    name={isCollapsed ? "caret-forward" : "caret-down"}
                    size={12}
                    className={
                      pressed ? "text-primaryGreen" : "text-primaryGray"
                    }
                  />
                </>
              )}
            </ScalePressable>
          );
        }}
        onAdd={add}
        onEdit={(id) => router.push({ pathname: "/edit-loan", params: { id } })}
        onDetails={(id) =>
          router.push({ pathname: "/loan-details", params: { id } })
        }
        onDelete={deleteLoan}
        onSchedule={setScheduleId}
        emptyState={
          <TransactionEmptyState log message="You don't have any loans yet." />
        }
        overview={(onActions) => (
          <View className="gap-3">
            <TransactionOverviewHeader
              entity="Loan"
              periodLabel="All saved loans"
              onReports={() => comingNext("Loan reports")}
              onAdd={add}
            />
            <DataRegion
              loading={loading}
              keepContentWhileLoading
              error={!entries.length ? error : undefined}
              retry={refetch}
            >
              <View className="gap-2 rounded-xl bg-inputField p-2">
                <TransactionMetricCards
                  loading={loading}
                  metrics={[
                    {
                      label: "Total Loan",
                      value: formatIncomeAmount(stats.totalLoan),
                      background: "bg-productCountBackground",
                      foreground: "text-productCountText",
                    },
                    {
                      label: "Highest Loan",
                      value: formatIncomeAmount(stats.highestLoan),
                      background: "bg-productActiveBackground",
                      foreground: "text-productActiveText",
                    },
                  ]}
                />
                <View className="rounded-lg bg-white p-2">
                  <Text className="mb-2 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                    Upcoming Installment
                  </Text>
                  {loading ? (
                    <LoadingPulse
                      accessibilityLabel="Loading upcoming installment"
                      className="h-20 rounded-lg bg-inputField"
                    />
                  ) : stats.upcoming ? (
                    <LoanCard
                      entry={stats.upcoming}
                      upcoming
                      onActions={(anchor) => {
                        if (stats.upcoming) onActions(stats.upcoming, anchor);
                      }}
                    />
                  ) : (
                    <TransactionEmptyState message="You don't have any upcoming loan payments." />
                  )}
                </View>
              </View>
            </DataRegion>
          </View>
        )}
        renderEntry={(entry, onActions) => (
          <LoanCard
            entry={entry}
            onActions={(anchor) => onActions(entry, anchor)}
          />
        )}
      />
      {scheduleEntry && (
        <LoanScheduleSheet
          key={scheduleEntry.id}
          entry={scheduleEntry}
          onClose={() => setScheduleId(null)}
        />
      )}
    </>
  );
}
