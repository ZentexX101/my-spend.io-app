// Shared read-only policy page; preserve source content while reusing app controls.
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import type { LegalBlock } from "@/utils/legalContent";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
const TEXT_STYLES = {
  title: "mb-2 font-PlusJakartaSans-Bold-700 text-lg text-gray-900",
  updated: "mb-4 font-PlusJakartaSans-medium-500 text-sm text-gray-500",
  heading: "mb-2 font-PlusJakartaSans-Bold-700 text-base text-gray-900",
  subheading: "mb-1 font-PlusJakartaSans-SemiBold text-[15px] text-gray-800",
  paragraph:
    "mb-4 font-PlusJakartaSans-Regular text-[15px] leading-6 text-gray-600",
};
export default function LegalDocumentScreen({
  title,
  blocks,
}: {
  title: string;
  blocks: LegalBlock[];
}) {
  const router = useRouter(),
    insets = useSafeAreaInsets(),
    focused = useIsFocused();
  const [height, setHeight] = useState(0),
    [contentHeight, setContentHeight] = useState(0);
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });
  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {focused && <StatusBar style="dark" />}
      <View className="border-b border-inputFieldBorder px-4 py-2">
        <IncomePageHeader
          title={title}
          titleSize="base"
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/sign-in");
          }}
        />
      </View>
      <View
        className="flex-1"
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      >
        <Animated.ScrollView
          onContentSizeChange={(_, value) => setContentHeight(value)}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 40 + insets.bottom,
          }}
        >
          {blocks.map((block, index) => (
            <Text
              key={index}
              selectable
              accessibilityRole={
                block.kind === "title" ||
                block.kind === "heading" ||
                block.kind === "subheading"
                  ? "header"
                  : undefined
              }
              className={TEXT_STYLES[block.kind]}
            >
              {block.text}
            </Text>
          ))}
        </Animated.ScrollView>
        <ScrollIndicator
          scrollOffset={0}
          viewportHeight={height}
          contentHeight={contentHeight}
          animatedScrollOffset={offset}
          proportional
          trackStyle={{ right: 3 }}
        />
      </View>
    </View>
  );
}
