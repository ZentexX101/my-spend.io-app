// Displays a viewport-bounded, text-only selector for filter options.
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";

export interface FilterOption {
  id: string;
  label: string;
  value: string;
}

interface FilterOptionPickerProps {
  title: string;
  options: FilterOption[];
  selectedValues: string[];
  anchor: LayoutRectangle;
  viewport: { width: number; height: number };
  bottomClearance: number;
  multiple?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
}

const EDGE_GAP = 12;
const PREFERRED_WIDTH = 220;
const MAX_HEIGHT = 320;

export default function FilterOptionPicker({
  title,
  options,
  selectedValues,
  anchor,
  viewport,
  bottomClearance,
  multiple = true,
  onSelect,
  onClose,
}: FilterOptionPickerProps) {
  const [contentHeight, setContentHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onClose();
        return true;
      },
    );

    return () => subscription.remove();
  }, [onClose]);

  const width = Math.max(
    0,
    Math.min(PREFERRED_WIDTH, viewport.width - EDGE_GAP * 2),
  );
  const availableHeight = Math.max(
    0,
    viewport.height - bottomClearance - EDGE_GAP * 2,
  );
  const height = Math.min(MAX_HEIGHT, availableHeight);

  // Float over the filter, clamped inside its safe screen area.
  const left = Math.max(
    EDGE_GAP,
    Math.min(
      anchor.x + (anchor.width - width) / 2,
      viewport.width - width - EDGE_GAP,
    ),
  );
  const top = Math.max(
    EDGE_GAP,
    Math.min(
      anchor.y + (anchor.height - height) / 2,
      viewport.height - bottomClearance - EDGE_GAP - height,
    ),
  );

  return (
    <View className="absolute inset-0" style={{ zIndex: 30 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close ${title}`}
        onPress={onClose}
        className="absolute inset-0"
      />

      <View
        accessibilityViewIsModal
        className="absolute rounded-lg border border-inputFieldBorder bg-white px-3 py-4 shadow-xl"
        style={{ left, top, width, maxHeight: height }}
      >
        <Text
          accessibilityRole="header"
          className="mb-3 font-PlusJakartaSans-medium-500 text-[10px] text-primaryGray"
        >
          {title}
        </Text>

        <View style={{ flexShrink: 1 }}>
          <ScrollView
            style={{ flexShrink: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onLayout={(event) => setListHeight(event.nativeEvent.layout.height)}
            onContentSizeChange={(_width, nextHeight) =>
              setContentHeight(nextHeight)
            }
            onScroll={(event) =>
              setScrollOffset(event.nativeEvent.contentOffset.y)
            }
            contentContainerStyle={{ gap: 4, paddingRight: 8 }}
          >
            {options.length === 0 ? (
              <Text className="py-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                No options available.
              </Text>
            ) : (
              options.map((option) => {
                const selected = selectedValues.includes(option.value);

                return (
                  <ScalePressable
                    key={option.id}
                    accessibilityRole={multiple ? "checkbox" : "radio"}
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={option.label}
                    onPress={() => onSelect(option.value)}
                    className={`min-h-11 justify-center rounded-md px-3 py-2 hover:bg-lightPrimaryGreen web:cursor-pointer ${
                      selected ? "bg-inputField" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs text-primaryBlack ${
                        selected
                          ? "font-PlusJakartaSans-medium-500"
                          : "font-PlusJakartaSans-Regular"
                      }`}
                    >
                      {option.label}
                    </Text>
                  </ScalePressable>
                );
              })
            )}
          </ScrollView>

          <ScrollIndicator
            proportional
            contentHeight={contentHeight}
            viewportHeight={listHeight}
            scrollOffset={scrollOffset}
            trackStyle={{ top: 0, bottom: 0, right: 0 }}
          />
        </View>
      </View>
    </View>
  );
}
