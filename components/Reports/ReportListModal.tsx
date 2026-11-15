// Bounds report See-all lists to the viewport and reuses the green scroll indicator.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useState, type ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ReportListModal({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
      animationType={reduceMotion ? "none" : "fade"}
      onRequestClose={onClose}
      onShow={() => setScrollOffset(0)}
    >
      <View
        className="flex-1 items-center justify-center"
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
          paddingLeft: insets.left + 16,
          paddingRight: insets.right + 16,
        }}
      >
        <Pressable
          className="absolute inset-0 bg-black/40"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close report list"
        />
        <View
          accessibilityViewIsModal
          className="rounded-2xl border border-inputFieldBorder bg-white p-4"
          style={{
            width: Math.max(
              1,
              Math.min(440, width - insets.left - insets.right - 32),
            ),
            maxHeight: Math.max(1, height - insets.top - insets.bottom - 24),
          }}
        >
          <View className="mb-3 flex-row items-center gap-2">
            <Text
              accessibilityRole="header"
              className="min-w-0 flex-1 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
            >
              {title}
            </Text>
            <IncomeIconButton
              icon="close"
              label="Close report list"
              appearance="plain"
              onPress={onClose}
            />
          </View>
          <View style={{ flexShrink: 1, minHeight: 0 }}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingRight: 8 }}
              onLayout={(event) =>
                setViewportHeight(event.nativeEvent.layout.height)
              }
              onContentSizeChange={(_, next) => setContentHeight(next)}
              onScroll={(event) =>
                setScrollOffset(event.nativeEvent.contentOffset.y)
              }
              scrollEventThrottle={16}
            >
              {children}
            </ScrollView>
            <ScrollIndicator
              contentHeight={contentHeight}
              viewportHeight={viewportHeight}
              scrollOffset={scrollOffset}
              proportional
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
