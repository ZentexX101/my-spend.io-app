// Displays the Home tab bar with the Figma-matched center FAB cutout.
import AddExpenseIcon from "@/assets/icons/home/home-bottom-nav-add-expense.svg";
import ActiveHomeIcon from "@/assets/icons/home/home-bottom-nav-home-active.svg";
import HomeBottomNavFab from "@/assets/icons/home/home-bottom-nav-fab.svg";
import FabCutout from "@/assets/icons/home/home-bottom-nav-fab-cutout.svg";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface HomeBottomNavigationProps {
  onAddExpense: () => void;
  onHome?: () => void;
}

const TAB_HEIGHT = 72;
const FAB_SIZE = 54;
const CUTOUT_WIDTH = 66.5;
const CUTOUT_RADIUS = CUTOUT_WIDTH / 2;
const SIDE_OVERLAP = 2;

export const HomeBottomNavigation = ({
  onAddExpense,
  onHome,
}: HomeBottomNavigationProps) => {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // Keeps the center cutout aligned on every phone width.
  const sideWidth = width / 2 - CUTOUT_RADIUS + SIDE_OVERLAP;

  return (
    <View>
      <View className="relative" style={{ height: TAB_HEIGHT }}>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Home"
          accessibilityState={{ selected: true }}
          disabled={!onHome}
          onPress={onHome}
          className="absolute bottom-0 left-0 items-center justify-center rounded-tr-xl bg-white py-[7px]"
          style={{
            width: sideWidth,
            height: TAB_HEIGHT,
            zIndex: 1,
          }}
        >
          <View className="h-[58px] w-[104px] items-center justify-center gap-1 rounded-[33px] bg-[#FAFAFA] py-1.5">
            <ActiveHomeIcon width={32} height={32} />

            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGreen">
              Home
            </Text>
          </View>
        </Pressable>

        {/* This exact Figma SVG makes the white U surface below the transparent gap. */}
        <View
          pointerEvents="none"
          className="absolute bottom-0"
          style={{
            width: CUTOUT_WIDTH,
            height: 66,
            left: width / 2 - CUTOUT_RADIUS,
            zIndex: 2,
          }}
        >
          <FabCutout />
        </View>

        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Add expense"
          className="absolute bottom-0 right-0 items-center justify-center rounded-tl-xl bg-white py-[7px]"
          style={{
            width: sideWidth,
            height: TAB_HEIGHT,
            zIndex: 1,
          }}
          onPress={onAddExpense}
        >
          <View className="h-[58px] w-[104px] items-center justify-center gap-1 py-1.5">
            <AddExpenseIcon width={32} height={32} />

            <Text className="font-PlusJakartaSans-Regular text-xs text-[#5E5F60]">
              Add Expense
            </Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add expense"
          accessibilityHint="Opens the add expense form"
          className="absolute items-center justify-center"
          style={{
            width: FAB_SIZE,
            height: FAB_SIZE,
            left: "50%",
            top: -24,
            marginLeft: -FAB_SIZE / 2,
            zIndex: 3,
          }}
          onPress={onAddExpense}
        >
          <HomeBottomNavFab />
        </Pressable>
      </View>

      <View className="bg-white" style={{ height: bottom }} />
    </View>
  );
};
