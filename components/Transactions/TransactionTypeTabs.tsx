// Drives tab underline and label colour directly from pager progress.
import ScalePressable from "@/components/ui/ScalePressable";
import type { TransactionType } from "@/types/Transaction";
import { TRANSACTION_TYPES } from "@/utils/constants/transaction";
import { ScrollView, Text, View } from "react-native";
import Animated, {
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { useRef } from "react";

interface TabLayout {
  x: number;
  width: number;
}

interface TransactionTypeTabsProps {
  selectedType: TransactionType;
  pageProgress: SharedValue<number>;
  onSelectType: (type: TransactionType) => void;
}

function TabLabel({
  label,
  index,
  pageProgress,
}: {
  label: string;
  index: number;
  pageProgress: SharedValue<number>;
}) {
  const greenStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(pageProgress.value - index)),
  }));

  return (
    <View pointerEvents="none" accessible={false}>
      <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryBlack">
        {label}
      </Text>
      <Animated.View
        className="absolute inset-0"
        style={greenStyle}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryGreen">
          {label}
        </Text>
      </Animated.View>
    </View>
  );
}

export const TransactionTypeTabs = ({
  selectedType,
  pageProgress,
  onSelectType,
}: TransactionTypeTabsProps) => {
  const scrollRef = useAnimatedRef<ScrollView>();
  const measuredLayouts = useRef<TabLayout[]>([]);
  const layouts = useSharedValue<TabLayout[]>([]);
  const viewportWidth = useSharedValue(0);
  const contentWidth = useSharedValue(0);

  const indicatorStyle = useAnimatedStyle(() => {
    const position = Math.max(
      0,
      Math.min(TRANSACTION_TYPES.length - 1, pageProgress.value),
    );
    const lower = Math.floor(position);
    const upper = Math.min(lower + 1, TRANSACTION_TYPES.length - 1);
    const from = layouts.value[lower];
    const to = layouts.value[upper];

    if (!from || !to) {
      return { opacity: 0 };
    }

    const fraction = position - lower;
    const x = from.x + (to.x - from.x) * fraction;
    const width = from.width + (to.width - from.width) * fraction;

    return {
      opacity: 1,
      transform: [
        { translateX: x + (width - 100) / 2 },
        { scaleX: width / 100 },
      ],
    };
  });

  useAnimatedReaction(
    () => ({
      selectedIndex: TRANSACTION_TYPES.findIndex(
        (type) => type.value === selectedType,
      ),
      positions: layouts.value,
      viewport: viewportWidth.value,
      content: contentWidth.value,
    }),
    ({ selectedIndex, positions, viewport, content }) => {
      const tab = positions[selectedIndex];
      if (!tab || viewport <= 0 || content <= 0) return;

      const offset = Math.max(
        0,
        Math.min(content - viewport, tab.x + tab.width / 2 + 20 - viewport / 2),
      );

      scrollTo(scrollRef, offset, 0, false);
    },
    [selectedType],
  );

  return (
    <Animated.ScrollView
      ref={scrollRef}
      horizontal
      bounces={false}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onLayout={(event) => {
        viewportWidth.value = event.nativeEvent.layout.width;
      }}
      contentContainerStyle={{ paddingHorizontal: 20 }}
    >
      <View
        className="relative h-11 flex-row items-center gap-2"
        onLayout={(event) => {
          contentWidth.value = event.nativeEvent.layout.width + 40;
        }}
      >
        {TRANSACTION_TYPES.map((type, index) => (
          <ScalePressable
            key={type.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: selectedType === type.value }}
            accessibilityLabel={`Show ${type.label} form`}
            onWrapperLayout={(event) => {
              const { x, width } = event.nativeEvent.layout;

              measuredLayouts.current[index] = { x, width };
              layouts.value = measuredLayouts.current.slice();
            }}
            className="h-11 justify-center px-3 web:cursor-pointer"
            onPress={() => onSelectType(type.value)}
          >
            <TabLabel
              label={type.label}
              index={index}
              pageProgress={pageProgress}
            />
          </ScalePressable>
        ))}

        <Animated.View
          pointerEvents="none"
          className="bg-primaryGreen"
          style={[
            {
              position: "absolute",
              left: 0,
              bottom: 0,
              height: 2,
              width: 100,
            },
            indicatorStyle,
          ]}
        />
      </View>
    </Animated.ScrollView>
  );
};
