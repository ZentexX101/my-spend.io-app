import ReadLoadingRegion from "@/components/ui/ReadLoadingRegion";
import DetailPdfButton from "@/components/Transactions/DetailPdfButton";
import useScreenRefresh from "@/hooks/useScreenRefresh";
// Displays one existing Expense; fixed actions never cover the scrollable summary.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ExpenseSummary from "@/components/Expense/ExpenseSummary";
import { expenseEntryToDraft } from "@/utils/expense";
import type { ExpenseEntry } from "@/types/Expense";
import { ScrollView, View } from "react-native";

interface ExpenseDetailsScreenProps {
  entry: ExpenseEntry;
  onBack: () => void;
  onHome: () => void;
  onAddExpense: () => void;
}

export default function ExpenseDetailsScreen({
  entry,
  onBack,
  onHome,
  onAddExpense,
}: ExpenseDetailsScreenProps) {
  const refresh = useScreenRefresh(
    [["expenses", "detail", entry.id]],
    true,
    true,
  );
  return (
    <View className="flex-1 bg-white">
      <IncomePageHeader notifications title="Expense Details" onBack={onBack} />
      <ScrollView
        refreshControl={refresh.control}
        alwaysBounceVertical
        className="flex-1"
        contentContainerClassName="px-5 py-6"
        showsVerticalScrollIndicator={false}
      >
        {refresh.feedback}
        <ReadLoadingRegion loading={refresh.fetching}>
          <ExpenseSummary
            title="Expense Summary"
            draft={{
              ...expenseEntryToDraft(entry),
              image: entry.imageUrl
                ? { uri: entry.imageUrl, name: "Receipt", width: 0, height: 0 }
                : undefined,
            }}
          />
        </ReadLoadingRegion>
      </ScrollView>
      <View className="gap-3 bg-white px-5 pb-3 pt-3">
        <DetailPdfButton
          loading={refresh.fetching}
          record={{ kind: "Expense", entry }}
          disabled={refresh.fetching}
        />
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
