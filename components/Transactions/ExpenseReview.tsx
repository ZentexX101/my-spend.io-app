// Reviews the preserved Expense draft; only Submit creates a local preview entry.
import CommonButton from "@/components/CommonButton";
import ExpenseSummary from "@/components/Expense/ExpenseSummary";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import type { ExpenseDraft } from "@/types/Transaction";
import { StatusBar } from "expo-status-bar";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
export default function ExpenseReview({
  draft,
  submitted,
  onBack,
  onSubmit,
  onAddExpense,
  onHome,
}: {
  draft: ExpenseDraft;
  submitted: boolean;
  onBack: () => void;
  onSubmit: () => void;
  onAddExpense: () => void;
  onHome: () => void;
}) {
  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <IncomePageHeader title="Add Expense" onBack={onBack} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-6"
        showsVerticalScrollIndicator={false}
      >
        <ExpenseSummary title="Expense Review" draft={draft} />
        <Text className="pt-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
          Preview only. Entries are kept for this app session; alerts are not
          scheduled.
        </Text>
      </ScrollView>
      <View className="flex-row gap-3 bg-white px-5 pb-3 pt-3">
        <View className="flex-1">
          <CommonButton
            variant="secondary"
            buttonText="Back"
            onPressFunc={onBack}
          />
        </View>
        <View className="flex-1">
          <CommonButton
            buttonText={submitted ? "View Expenses" : "Submit"}
            onPressFunc={onSubmit}
          />
        </View>
      </View>
      <View className="bg-white pt-9">
        <HomeBottomNavigation onHome={onHome} onAddExpense={onAddExpense} />
      </View>
    </SafeAreaView>
  );
}
