// Coordinates the My Income preview, searchable log, and screen actions.
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomeIconButton, {
  IncomeIcon,
} from "@/components/Income/IncomeIconButton";
import IncomeOverview from "@/components/Income/IncomeOverview";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { IncomeEntry } from "@/types/Income";
import {
  INCOME_PREVIEW_ENTRIES,
  INCOME_PREVIEW_OVERVIEW,
} from "@/utils/constants/income";
import { parseDateOnly } from "@/utils/date";

import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { SectionList, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_HEIGHT = 72;

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const formatAmount = (amount: number) => moneyFormatter.format(amount);

export default function IncomeScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const [search, setSearch] = useState("");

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
    const query = search.trim().toLowerCase();
    const groups = new Map<
      string,
      { key: string; title: string; data: IncomeEntry[] }
    >();

    // YYYY-MM-DD strings sort chronologically without UTC conversion.
    const entries = [...INCOME_PREVIEW_ENTRIES].sort((a, b) =>
      b.date.localeCompare(a.date),
    );

    for (const entry of entries) {
      const searchable =
        `${entry.source.name} ${entry.paymentMethod} ${entry.notes}`.toLowerCase();

      if (query && !searchable.includes(query)) continue;

      const date = parseDateOnly(entry.date);
      if (!date) continue;

      const key = entry.date.slice(0, 7);
      let group = groups.get(key);

      if (!group) {
        group = {
          key,
          title: date.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          }),
          data: [],
        };
        groups.set(key, group);
      }

      group.data.push(entry);
    }

    return [...groups.values()];
  }, [search]);

  return (
    <View className="flex-1 bg-white">
      <View className="min-h-14 flex-row items-center border-b border-inputFieldBorder px-2">
        <IncomeIconButton
          icon="chevron-back"
          label="Go back"
          onPress={() => router.back()}
        />
        <Text
          accessibilityRole="header"
          className="flex-1 font-PlusJakartaSans-medium-500 text-base text-primaryBlack"
        >
          My Income
        </Text>
        <IncomeIconButton
          icon="ellipsis-horizontal"
          label="Income page options"
          onPress={() => comingNext("Income page options")}
        />
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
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
        ListHeaderComponent={
          <View className="gap-5 pb-3">
            <IncomeOverview
              data={INCOME_PREVIEW_OVERVIEW}
              formatAmount={formatAmount}
              onReports={() => comingNext("Income reports")}
              onDateRange={() => comingNext("Overview date range")}
              onAdd={openAddIncome}
            />

            <View>
              <Text className="mb-2 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                Income Log
              </Text>

              <View className="flex-row items-center">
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
                  onPress={() => comingNext("Income filter")}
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
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View className="mb-3 flex-row items-center justify-between rounded-md bg-inputField p-3">
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
              {section.title}
            </Text>
            <IncomeIcon
              name="chevron-forward"
              size={12}
              className="text-primaryGray"
            />
          </View>
        )}
        renderItem={({ item }) => (
          <View className="mb-2 flex-row items-center gap-2 rounded border border-inputFieldBorder bg-white p-3">
            <IncomeSourceIcon source={item.source} />

            <View className="min-w-0 flex-1 gap-1">
              <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
                {item.source.name}
              </Text>
              <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                {parseDateOnly(item.date)?.toLocaleDateString("en-US", {
                  month: "short",
                  day: "2-digit",
                  year: "numeric",
                })}
              </Text>
            </View>

            <Text className="shrink font-PlusJakartaSans-medium-500 text-sm text-primaryGreen">
              {formatAmount(item.amount)}
            </Text>
            <IncomeIconButton
              icon="ellipsis-vertical"
              label={`Actions for ${item.source.name} income`}
              onPress={() => comingNext("Income row actions")}
            />
          </View>
        )}
        ListEmptyComponent={
          <Text className="py-8 text-center font-PlusJakartaSans-Regular text-sm text-primaryGray">
            {search.trim()
              ? "No incomes match your search."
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
    </View>
  );
}
