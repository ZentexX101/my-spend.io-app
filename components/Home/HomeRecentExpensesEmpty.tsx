// Shows the Home empty state when the user has not added any expenses yet.

import AddExpensePlusIcon from "@/assets/icons/home/home-add-expense-plus.svg";
import EmptyExpenseCardLargeIcon from "@/assets/icons/home/home-empty-expense-card-large.svg";
import EmptyExpenseCardMediumIcon from "@/assets/icons/home/home-empty-expense-card-medium.svg";
import EmptyExpenseCardSmallIcon from "@/assets/icons/home/home-empty-expense-card-small.svg";
import RecentExpensesPattern from "@/assets/icons/home/home-recent-expenses-pattern.svg";
import { Pressable, Text, View } from "react-native";
import HomeRefreshDots from "./HomeRefreshDots";

interface HomeRecentExpensesEmptyProps {
  onAddExpense: () => void;
}

export const HomeRecentExpensesEmpty = ({
  onAddExpense,
}: HomeRecentExpensesEmptyProps) => {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          Recent Expenses
        </Text>
        <HomeRefreshDots source="expenses" label="Refreshing recent expenses" />
      </View>

      <View className="h-[237px] overflow-hidden rounded-lg bg-[#FAF9F9]">
        <View
          pointerEvents="none"
          className="absolute"
          style={{ left: -7, top: -155 }}
        >
          <RecentExpensesPattern />
        </View>

        <View
          pointerEvents="none"
          className="absolute inset-x-0 items-center"
          style={{ top: 48 }}
        >
          <View className="relative h-[83px] w-[210px]">
            <View
              className="absolute h-[36px] w-[153px] rounded-md border border-white bg-[#F5F7F9]"
              style={{ right: 0, top: 0 }}
            >
              <View className="flex-1 flex-row items-center gap-1 px-1">
                <View className="items-center justify-center rounded border border-[#EEEEEE] bg-white p-1">
                  <EmptyExpenseCardSmallIcon />
                </View>

                <View className="gap-1">
                  <View className="h-1.5 w-[76px] rounded-full bg-[#DFE3E6]" />
                  <View className="h-1.5 w-[45px] rounded-full bg-[#DFE3E6]" />
                </View>
              </View>
            </View>

            <View
              className="absolute h-[41px] w-[179px] rounded-md border border-white bg-[#F5F7F9]"
              style={{ left: 16, top: 16 }}
            >
              <View className="flex-1 flex-row items-center gap-1 px-1">
                <View className="items-center justify-center rounded border border-[#EEEEEE] bg-white p-1">
                  <EmptyExpenseCardMediumIcon />
                </View>

                <View className="gap-1">
                  <View className="h-2 w-[88px] rounded-full bg-[#DFE3E6]" />
                  <View className="h-2 w-[52px] rounded-full bg-[#DFE3E6]" />
                </View>
              </View>
            </View>

            <View
              className="absolute h-[49px] w-[210px] rounded-lg border border-white bg-white"
              style={{ left: 0, top: 34 }}
            >
              <View className="flex-1 flex-row items-center gap-1 px-2">
                <View className="items-center justify-center rounded border border-[#EEEEEE] bg-white p-1">
                  <EmptyExpenseCardLargeIcon />
                </View>

                <View className="gap-1">
                  <View className="h-2 w-[104px] rounded-full bg-[#DFE3E6]" />
                  <View className="h-2 w-[61px] rounded-full bg-[#DFE3E6]" />
                </View>
              </View>
            </View>
          </View>
        </View>

        <View className="absolute inset-x-0 items-center" style={{ top: 140 }}>
          <Text className="font-PlusJakartaSans-Regular text-[10px] text-[#4F4F4F]">
            You do not have any Expense yet
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add expense"
            className="mt-1.5 flex-row items-center gap-1 rounded bg-primaryGreen px-3 py-2"
            onPress={onAddExpense}
          >
            <AddExpensePlusIcon />

            <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-white">
              Add Expense
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};
