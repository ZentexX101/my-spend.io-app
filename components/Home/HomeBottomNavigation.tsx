// Preserve the accepted bar/cutout geometry; only icon controls scale on press.
import HomeIcon from "@/assets/icons/home/bottom-nav-home.svg";
import AssistantIcon from "@/assets/icons/home/bottom-nav-assistant.svg";
import AddIcon from "@/assets/icons/home/bottom-nav-add.svg";
import FabCutout from "@/assets/icons/home/home-bottom-nav-fab-cutout.svg";
import ScalePressable from "@/components/ui/ScalePressable";
import { useFocusEffect, usePathname, useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface HomeBottomNavigationProps {
  onAddExpense: () => void;
  onHome?: () => void;
  onAssistant?: () => void;
}
const TAB_HEIGHT = 72;
const FAB_SIZE = 54;
const CUTOUT_WIDTH = 66.5;
const CUTOUT_RADIUS = CUTOUT_WIDTH / 2;
const SIDE_OVERLAP = 2;
export const HomeBottomNavigation = ({
  onAddExpense,
  onHome,
  onAssistant,
}: HomeBottomNavigationProps) => {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const pathname = usePathname();
  // The visible route owns selection, including a form/sheet above Home.
  const homeSelected = pathname === "/home";
  const assistantSelected = pathname === "/assistant";
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, []),
  );
  const openAssistant = () => {
    if (opening.current || pathname === "/assistant") return;
    opening.current = true;
    if (onAssistant) onAssistant();
    else router.navigate("/assistant");
  };
  const sideWidth = width / 2 - CUTOUT_RADIUS + SIDE_OVERLAP;
  return (
    <View>
      <View className="relative" style={{ height: TAB_HEIGHT }}>
        <View
          className="items-center justify-center rounded-tr-xl bg-white py-[7px]"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: sideWidth,
            height: TAB_HEIGHT,
            zIndex: 1,
          }}
        >
          <ScalePressable
            accessibilityRole="tab"
            accessibilityLabel="Home"
            accessibilityState={{ selected: homeSelected }}
            disabled={!onHome}
            onPress={onHome}
            className="h-[58px] w-20 items-center justify-center gap-1 py-1.5"
          >
            {({ pressed }) => (
              <>
                <View className="h-8 w-8 items-center justify-center">
                  <HomeIcon
                    color={
                      pressed || homeSelected ? "#00A46B" : "#545454"
                    }
                  />
                </View>
                <Text
                  className={`font-PlusJakartaSans-Regular text-xs ${homeSelected || pressed ? "text-primaryGreen" : "text-primaryGray"}`}
                >
                  Home
                </Text>
              </>
            )}
          </ScalePressable>
        </View>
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
        <View
          className="items-center justify-center rounded-tl-xl bg-white py-[7px]"
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: sideWidth,
            height: TAB_HEIGHT,
            zIndex: 1,
          }}
        >
          <ScalePressable
            accessibilityRole="tab"
            accessibilityLabel="Assistant"
            accessibilityState={{ selected: assistantSelected }}
            onPress={openAssistant}
            className="h-[58px] w-20 items-center justify-center gap-1 py-1.5"
          >
            {({ pressed }) => (
              <>
                <View className="h-8 w-8 items-center justify-center">
                  <AssistantIcon
                    color={
                      pressed || assistantSelected
                        ? "#00A46B"
                        : "#545454"
                    }
                  />
                </View>
                <Text
                  className={`font-PlusJakartaSans-Regular text-xs ${assistantSelected || pressed ? "text-primaryGreen" : "text-primaryGray"}`}
                >
                  Assistant
                </Text>
              </>
            )}
          </ScalePressable>
        </View>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Add transaction"
          accessibilityHint="Opens the transaction bottom sheet"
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
          <AddIcon />
        </ScalePressable>
      </View>
      <View className="bg-white" style={{ height: bottom }} />
    </View>
  );
};
