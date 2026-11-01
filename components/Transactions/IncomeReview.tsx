// Reviews an Income draft before submission, with preserved form navigation.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import type { IncomeDraft } from "@/types/Transaction";
import { parseDateOnly } from "@/utils/date";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface IncomeReviewProps {
  draft: IncomeDraft;
  currencySymbol?: string;
  onBack: () => void;
  onSubmit: () => void;
  onAddExpense: () => void;
}

export default function IncomeReview({
  draft,
  currencySymbol = "$",
  onBack,
  onSubmit,
  onAddExpense,
}: IncomeReviewProps) {
  const date = parseDateOnly(draft.date);

  const displayDate =
    date?.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? "—";

  const rows = [
    {
      id: "amount",
      label: "Amount:",
      // Keep the entered decimals instead of rounding to a whole number.
      value: `${currencySymbol}${draft.amount.trim()}`,
    },
    { id: "date", label: "Date:", value: displayDate },
    { id: "source", label: "Source:", value: draft.source },
    {
      id: "payment",
      label: "Payment Method:",
      value: draft.paymentMethod || "—",
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      <StatusBar style="dark" />

      <View className="min-h-14 justify-center bg-white px-5 shadow-sm shadow-primaryBlack/10">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Income form"
          className="min-h-11 flex-row items-center gap-1.5 self-start"
          onPress={onBack}
        >
          <Text className="text-primaryBlack">
            <Ionicons name="chevron-back-outline" size={20} />
          </Text>

          <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
            Add Income
          </Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-6"
        showsVerticalScrollIndicator={false}
      >
        <View className="rounded-2xl bg-inputField px-3 py-4">
          <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
            Income Review
          </Text>

          {rows.map((row, index) => (
            <View
              key={row.id}
              className={`min-h-[34px] flex-row items-start gap-3 py-2 ${
                index < rows.length - 1 ? "mb-2" : ""
              }`}
            >
              <Text className="flex-1 font-PlusJakartaSans-Regular text-sm text-primaryGray">
                {row.label}
              </Text>

              <Text className="flex-1 text-right font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                {row.value}
              </Text>
            </View>
          ))}
        </View>

        <View className="mt-2 rounded-xl bg-inputField px-3 py-4">
          <Text className="mb-2 font-PlusJakartaSans-Regular text-sm text-primaryGray">
            Notes:
          </Text>

          <Text className="font-PlusJakartaSans-SemiBold text-sm leading-5 text-primaryBlack">
            {draft.notes.trim() || "—"}
          </Text>
        </View>
      </ScrollView>

      {/* Submit remains visible without covering scrollable review content. */}
      <View className="bg-white px-5 pb-3 pt-3">
        <CommonButton buttonText="Submit" onPressFunc={onSubmit} />
      </View>

      {/* Clearance prevents the raised centre button overlapping Submit. */}
      <View className="bg-white pt-9">
        <HomeBottomNavigation onAddExpense={onAddExpense} />
      </View>
    </SafeAreaView>
  );
}
