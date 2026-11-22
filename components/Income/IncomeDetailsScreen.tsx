import ReadLoadingRegion from "@/components/ui/ReadLoadingRegion";
import useScreenRefresh from "@/hooks/useScreenRefresh";
// Displays one existing Income; fixed actions never cover the scrollable summary.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import IncomeSummary from "@/components/Income/IncomeSummary";
import type { IncomeEntry } from "@/types/Income";
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { ScrollView, View } from "react-native";

interface IncomeDetailsScreenProps {
  entry: IncomeEntry;
  onBack: () => void;
  onOptions: () => void;
  onDownload: () => void;
  onHome: () => void;
  onAddExpense: () => void;
}

export default function IncomeDetailsScreen({
  entry,
  onBack,
  onOptions,
  onDownload,
  onHome,
  onAddExpense,
}: IncomeDetailsScreenProps) {
  const formatIncomeAmount = useAccountMoney();
  const refresh = useScreenRefresh([["incomes", "detail", entry.id]], true, true);
  return (
    <View className="flex-1 bg-white">
      <IncomePageHeader notifications
        title="Income Details"
        onBack={onBack}
        onOptions={onOptions}
      />
      <ScrollView
        refreshControl={refresh.control}
        alwaysBounceVertical
        className="flex-1"
        contentContainerClassName="px-5 py-6"
        showsVerticalScrollIndicator={false}
      >
        {refresh.feedback}
        <ReadLoadingRegion loading={refresh.fetching}>
          <IncomeSummary
            title="Income Summary"
            dateLabel="Date Received:"
            amount={formatIncomeAmount(entry.amount)}
            date={entry.date}
            source={entry.source.name}
            paymentMethod={entry.paymentMethod}
            notes={entry.notes}
          />
        </ReadLoadingRegion>
      </ScrollView>
      <View className="gap-3 bg-white px-5 pb-3 pt-3">
        <CommonButton buttonText="Download" onPressFunc={onDownload} />
        <CommonButton
          buttonText="Done"
          variant="secondary"
          onPressFunc={onBack}
        />
      </View>
      <View className="bg-white pt-9">
        <HomeBottomNavigation onHome={onHome} onAddExpense={onAddExpense} />
      </View>
    </View>
  );
}
