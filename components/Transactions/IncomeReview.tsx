// Reviews the shared Income draft without saving or rounding entered decimals.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomeSummary from "@/components/Income/IncomeSummary";
import ScalePressable from "@/components/ui/ScalePressable";
import type { IncomeDraft } from "@/types/Transaction";
import { useFormCurrency } from "@/hooks/useFormCurrency";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface IncomeReviewProps {
  draft: IncomeDraft;
  submitting?: boolean;
  currencySymbol?: string;
  onBack: () => void;
  onSubmit: () => void;
  onAddExpense: () => void;
}

export default function IncomeReview({
  draft,
  submitting = false,
  currencySymbol,
  onBack,
  onSubmit,
  onAddExpense,
}: IncomeReviewProps) {
  const { prefix } = useFormCurrency();
  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <View className="min-h-14 justify-center bg-white px-5 shadow-sm shadow-primaryBlack/10">
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Back to Income form"
          className="min-h-11 flex-row items-center gap-1.5 self-start web:cursor-pointer"
          onPress={onBack}
        >
          <Text className="text-primaryBlack">
            <Ionicons name="chevron-back-outline" size={20} />
          </Text>
          <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
            Add Income
          </Text>
        </ScalePressable>
      </View>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-6"
        showsVerticalScrollIndicator={false}
      >
        <IncomeSummary
          title="Income Review"
          amount={(currencySymbol ?? prefix) + draft.amount.trim()}
          date={draft.date}
          source={draft.source}
          paymentMethod={draft.paymentMethod}
          notes={draft.notes}
        />
      </ScrollView>
      <View className="bg-white px-5 pb-3 pt-3">
        <CommonButton buttonText="Submit" condition={submitting} showLoadingIndicator onPressFunc={onSubmit} />
      </View>
      {/* Clearance prevents the raised centre button overlapping Submit. */}
      <View className="bg-white pt-9">
        <HomeBottomNavigation onAddExpense={onAddExpense} />
      </View>
    </SafeAreaView>
  );
}
