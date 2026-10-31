// Displays grouped income sources above the form, with a shared scroll indicator.
import BusinessIcon from "@/assets/icons/transactions/income-source-business.svg";
import FreelanceIcon from "@/assets/icons/transactions/income-source-freelance.svg";
import InvestmentsIcon from "@/assets/icons/transactions/income-source-investments.svg";
import OthersIcon from "@/assets/icons/transactions/income-source-others.svg";
import RentalIcon from "@/assets/icons/transactions/income-source-rental.svg";
import SalaryListIcon from "@/assets/icons/transactions/income-source-salary-list.svg";
import SalaryFieldIcon from "@/assets/icons/transactions/income-source-salary.svg";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import type { IncomeSourceOption } from "@/types/Transaction";
import { Image } from "expo-image";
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

const LOCAL_ICONS = {
  salary: SalaryListIcon,
  investments: InvestmentsIcon,
  freelance: FreelanceIcon,
  business: BusinessIcon,
  rental: RentalIcon,
  others: OthersIcon,
};

const MAX_PICKER_HEIGHT = 314;

interface IncomeSourceIconProps {
  source: IncomeSourceOption;
  size?: 16 | 32;
}

// Uses the same category imagery in both the field and dropdown.
export function IncomeSourceIcon({ source, size = 32 }: IncomeSourceIconProps) {
  const Icon = source.iconKey ? LOCAL_ICONS[source.iconKey] : undefined;
  const useSalaryFieldIcon = size === 16 && source.iconKey === "salary";

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full bg-inputField"
      style={{
        width: size,
        height: size,
        backgroundColor: source.color,
        boxShadow: source.insetShadow,
      }}
    >
      {source.imageUrl ? (
        <Image
          source={{ uri: source.imageUrl }}
          contentFit="contain"
          style={{ width: size, height: size }}
        />
      ) : useSalaryFieldIcon ? (
        <SalaryFieldIcon />
      ) : Icon ? (
        <View
          style={{
            width: 20,
            height: 20,
            transform: [{ scale: size === 16 ? 0.6 : 1 }],
          }}
        >
          <Icon />
        </View>
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
          {source.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

interface IncomeSourcePickerProps {
  anchor: LayoutRectangle;
  viewportHeight: number;
  sources: IncomeSourceOption[];
  mostUsedNames: string[];
  selectedName: string;
  onSelect: (source: IncomeSourceOption) => void;
  onClose: () => void;
}

export default function IncomeSourcePicker({
  anchor,
  viewportHeight,
  sources,
  mostUsedNames,
  selectedName,
  onSelect,
  onClose,
}: IncomeSourcePickerProps) {
  const [contentHeight, setContentHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    // Back closes the dropdown before navigating away from the sheet.
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onClose();
        return true;
      },
    );

    return () => subscription.remove();
  }, [onClose]);

  const mostUsedSet = new Set(mostUsedNames.map((name) => name.toLowerCase()));

  const mostUsed = sources.filter((source) =>
    mostUsedSet.has(source.name.toLowerCase()),
  );

  // Agreed presentation: categories shown above are omitted from the second group.
  const remaining = sources.filter(
    (source) => !mostUsedSet.has(source.name.toLowerCase()),
  );

  const sections = [
    ...(mostUsed.length
      ? [{ title: "Most Used Categories", data: mostUsed, isMostUsed: true }]
      : []),
    { title: "All Categories", data: remaining, isMostUsed: false },
  ];

  const fieldTop = Math.min(Math.max(anchor.y, 0), viewportHeight);
  const fieldBottom = Math.min(
    Math.max(anchor.y + anchor.height, 0),
    viewportHeight,
  );

  const spaceBelow = viewportHeight - fieldBottom;
  const spaceAbove = fieldTop;

  const openBelow = spaceBelow >= Math.min(MAX_PICKER_HEIGHT, spaceAbove);

  const pickerHeight = Math.min(
    MAX_PICKER_HEIGHT,
    openBelow ? spaceBelow : spaceAbove,
  );

  const pickerTop = openBelow ? fieldBottom : fieldTop - pickerHeight;

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 20 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close income source selector"
        style={StyleSheet.absoluteFillObject}
        onPress={onClose}
      />

      <View
        className="absolute rounded-lg border border-inputFieldBorder bg-white"
        style={{
          top: pickerTop,
          left: anchor.x,
          width: anchor.width,
          height: pickerHeight,
          boxShadow: "0px 10px 24px rgba(51,51,51,0.25)",
        }}
      >
        <View className="flex-1 py-4 pl-3 pr-6">
          {sources.length === 0 ? (
            <Text className="py-4 font-PlusJakartaSans-Regular text-xs text-primaryGray">
              No income sources available.
            </Text>
          ) : (
            <SectionList
              className="flex-1"
              sections={sections}
              keyExtractor={(item) => item.id}
              extraData={selectedName}
              stickySectionHeadersEnabled={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              scrollEventThrottle={16}
              onLayout={(event) => {
                setListHeight(event.nativeEvent.layout.height);
              }}
              onContentSizeChange={(_, height) => {
                setContentHeight(height);
              }}
              onScroll={(event) => {
                setScrollOffset(event.nativeEvent.contentOffset.y);
              }}
              renderSectionHeader={({ section }) =>
                section.data.length ? (
                  <Text
                    className={`font-PlusJakartaSans-medium-500 text-xs text-primaryGray ${
                      section.isMostUsed ? "mb-3" : "mb-2"
                    }`}
                  >
                    {section.title}
                  </Text>
                ) : null
              }
              renderItem={({ item, section }) => {
                const isSelected = item.name === selectedName;

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    hitSlop={2}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={`flex-row items-center gap-3 rounded-md px-2 ${
                      section.isMostUsed ? "mb-3 py-2" : "mb-1 py-1"
                    } ${
                      section.isMostUsed || isSelected
                        ? "bg-inputField"
                        : "bg-white"
                    }`}
                  >
                    <IncomeSourceIcon source={item} />

                    <Text className="flex-1 font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                      {item.name}
                    </Text>
                  </Pressable>
                );
              }}
            />
          )}
        </View>

        {contentHeight > listHeight && listHeight > 0 && (
          <View
            pointerEvents="none"
            className="absolute bottom-4 right-2 top-4 w-2 rounded-full bg-inputField"
          >
            <ScrollIndicator
              contentHeight={contentHeight}
              viewportHeight={listHeight}
              scrollOffset={scrollOffset}
              proportional
              thumbHeight={40}
              trackStyle={{
                top: 0,
                bottom: 0,
                right: 1,
                width: 6,
              }}
            />
          </View>
        )}
      </View>
    </View>
  );
}
