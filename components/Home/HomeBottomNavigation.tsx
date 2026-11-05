// Displays the Home tab bar with the Figma-matched center FAB cutout.
import AddExpenseIcon from "@/assets/icons/home/home-bottom-nav-add-expense.svg";
import ActiveAddExpenseIcon from "@/assets/icons/home/home-bottom-nav-add-expense-active.svg";
import ActiveHomeIcon from "@/assets/icons/home/home-bottom-nav-home-active.svg";
import InactiveHomeIcon from "@/assets/icons/home/home-bottom-nav-home-outline-gray.svg";
import HomeBottomNavFab from "@/assets/icons/home/home-bottom-nav-fab.svg";
import FabCutout from "@/assets/icons/home/home-bottom-nav-fab-cutout.svg";
import { Text, useWindowDimensions, View } from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface HomeBottomNavigationProps {
  onAddExpense: () => void;
  onHome?: () => void;
  activeTab?: "home" | "add";
}

const TAB_HEIGHT = 72;
const FAB_SIZE = 54;
const CUTOUT_WIDTH = 66.5;
const CUTOUT_RADIUS = CUTOUT_WIDTH / 2;
const SIDE_OVERLAP = 2;

export const HomeBottomNavigation = ({
  onAddExpense,
  onHome,
  activeTab = "home",
}: HomeBottomNavigationProps) => {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // Keeps the center cutout aligned on every phone width.
  const sideWidth = width / 2 - CUTOUT_RADIUS + SIDE_OVERLAP;

  return (
    <View>
      <View className="relative" style={{ height: TAB_HEIGHT }}>
        <ScalePressable
          accessibilityRole="tab"
          accessibilityLabel="Home"
          accessibilityState={{ selected: activeTab === "home" }}
          disabled={!onHome}
          onPress={onHome}
          className="h-full w-full items-center justify-center rounded-tr-xl bg-white py-[7px]"
          wrapperStyle={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: sideWidth,
            height: TAB_HEIGHT,
            zIndex: 1,
          }}
        >
          <View
            className={`h-[58px] w-[104px] items-center justify-center gap-1 rounded-[33px] py-1.5 ${activeTab === "home" ? "bg-subtleSurface" : ""}`}
          >
            {activeTab === "home" ? <ActiveHomeIcon /> : <InactiveHomeIcon />}

            <Text
              className={`font-PlusJakartaSans-Regular text-xs ${activeTab === "home" ? "text-primaryGreen" : "text-primaryGray"}`}
            >
              Home
            </Text>
          </View>
        </ScalePressable>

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

        <ScalePressable
          accessibilityRole="tab"
          accessibilityLabel="Add expense"
          accessibilityState={{ selected: activeTab === "add" }}
          className="h-full w-full items-center justify-center rounded-tl-xl bg-white py-[7px]"
          wrapperStyle={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: sideWidth,
            height: TAB_HEIGHT,
            zIndex: 1,
          }}
          onPress={onAddExpense}
        >
          <View className="h-[58px] w-[104px] items-center justify-center gap-1 py-1.5">
            {activeTab === "add" ? (
              <ActiveAddExpenseIcon />
            ) : (
              <AddExpenseIcon />
            )}

            <Text
              className={`font-PlusJakartaSans-Regular text-xs ${activeTab === "add" ? "text-primaryGreen" : "text-primaryGray"}`}
            >
              Add Expense
            </Text>
          </View>
        </ScalePressable>

        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Add expense"
          accessibilityHint="Opens the add expense form"
          className="h-full w-full items-center justify-center"
          wrapperStyle={{
            position: "absolute",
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
        </ScalePressable>
      </View>

      <View className="bg-white" style={{ height: bottom }} />
    </View>
  );
};
