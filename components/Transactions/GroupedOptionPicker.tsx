// Shared anchored, single-select dropdown for sources, categories and events.
// The caller supplies sections/artwork; this component owns bounds and scrolling.
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";

export interface NamedOption {
  id: string;
  name: string;
}
export interface OptionSection<T extends NamedOption> {
  key: string;
  title: string;
  data: T[];
  highlighted?: boolean;
}

interface GroupedOptionPickerProps<T extends NamedOption> {
  label: string;
  sections: OptionSection<T>[];
  selectedName: string;
  anchor: LayoutRectangle;
  viewportHeight: number;
  maxHeight?: number;
  placement?: "auto" | "below";
  renderIcon?: (option: T) => ReactNode;
  footer?: ReactNode;
  onSelect: (option: T) => void;
  onClose: () => void;
}

export default function GroupedOptionPicker<T extends NamedOption>({
  label,
  sections,
  selectedName,
  anchor,
  viewportHeight,
  maxHeight = 314,
  placement = "auto",
  renderIcon,
  footer,
  onSelect,
  onClose,
}: GroupedOptionPickerProps<T>) {
  const [contentHeight, setContentHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);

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

  const fieldTop = Math.min(Math.max(anchor.y, 0), viewportHeight);
  const fieldBottom = Math.min(
    Math.max(anchor.y + anchor.height, 0),
    viewportHeight,
  );
  const below = viewportHeight - fieldBottom;
  const openBelow =
    placement === "below" || below >= Math.min(maxHeight, fieldTop);
  const height = Math.max(0, Math.min(maxHeight, openBelow ? below : fieldTop));
  const top = openBelow ? fieldBottom : fieldTop - height;
  const nonEmptySections = sections.filter(
    (section) => section.data.length > 0,
  );

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 20 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close ${label}`}
        style={StyleSheet.absoluteFillObject}
        onPress={onClose}
      />
      <View
        accessibilityViewIsModal
        className="absolute rounded-lg border border-inputFieldBorder bg-white"
        style={{
          top,
          left: anchor.x,
          width: anchor.width,
          height,
          boxShadow: "0px 10px 24px rgba(51,51,51,0.25)",
        }}
      >
        <View className="flex-1 py-4 pl-3 pr-6">
          {nonEmptySections.length === 0 ? (
            <Text className="py-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
              No options available.
            </Text>
          ) : (
            <SectionList<T, OptionSection<T>>
              className="flex-1"
              sections={nonEmptySections}
              keyExtractor={(item) => item.id}
              extraData={selectedName}
              stickySectionHeadersEnabled={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              scrollEventThrottle={16}
              onLayout={(event) =>
                setListHeight(event.nativeEvent.layout.height)
              }
              onContentSizeChange={(_, nextHeight) =>
                setContentHeight(nextHeight)
              }
              onScroll={(event) => setOffset(event.nativeEvent.contentOffset.y)}
              renderSectionHeader={({ section }) =>
                section.title ? (
                  <Text
                    accessibilityRole="header"
                    className={`font-PlusJakartaSans-medium-500 text-xs text-primaryGray ${section.highlighted ? "mb-3" : "mb-2"}`}
                  >
                    {section.title}
                  </Text>
                ) : null
              }
              renderItem={({ item, section }) => {
                const selected = item.name === selectedName;
                return (
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel={item.name}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={`min-h-11 flex-row items-center gap-3 rounded-md px-2 hover:bg-lightPrimaryGreen web:cursor-pointer ${section.highlighted ? "mb-3 py-2" : "mb-1 py-1"} ${section.highlighted || selected ? "bg-inputField" : "bg-white"}`}
                  >
                    {renderIcon?.(item)}
                    <Text className="flex-1 font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                      {item.name}
                    </Text>
                  </ScalePressable>
                );
              }}
            />
          )}
          {footer && (
            <View
              onLayout={(event) =>
                setFooterHeight(event.nativeEvent.layout.height)
              }
            >
              {footer}
            </View>
          )}
        </View>
        {contentHeight > listHeight && listHeight > 0 && (
          <View
            pointerEvents="none"
            className="absolute bottom-4 right-2 top-4 w-2 rounded-full bg-inputField"
            style={{ bottom: 16 + (footer ? footerHeight : 0) }}
          >
            <ScrollIndicator
              contentHeight={contentHeight}
              viewportHeight={listHeight}
              scrollOffset={offset}
              proportional
              thumbHeight={40}
              trackStyle={{ top: 0, bottom: 0, right: 1, width: 6 }}
            />
          </View>
        )}
      </View>
    </View>
  );
}
