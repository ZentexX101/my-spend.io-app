import Ionicons from "@expo/vector-icons/Ionicons";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export interface PickerOption {
  label: string;
  value: string;
  subLabel?: string;
}

export interface PickerAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CountryCurrencyPickerProps {
  visible: boolean;
  anchor: PickerAnchor | null;
  data: PickerOption[];
  selectedValue: string;
  onClose: () => void;
  onSelect: (option: PickerOption) => void;
}

const CountryCurrencyPicker = ({
  visible,
  anchor,
  data,
  selectedValue,
  onClose,
  onSelect,
}: CountryCurrencyPickerProps) => {
  const [scrollOffset, setScrollOffset] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);

  useEffect(() => {
    if (visible) {
      // Prevents the scrollbar from using an old measurement on reopen.
      setScrollOffset(0);
      setContentHeight(0);
      setContainerHeight(0);
    }
  }, [visible]);

  if (!visible || !anchor) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1">
        {/* Closes the dropdown when the user taps outside it. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          className="absolute rounded-md border border-inputFieldBorder bg-white"
          style={{
            top: anchor.y + anchor.height + 7 + (StatusBar.currentHeight ?? 0),
            left: anchor.x,
            width: anchor.width,
            height: 180,
            elevation: 12,
          }}
        >
          {/* Small card padding remains, while the scrollbar stays on the border. */}
          <View className="flex-1 p-1">
            <FlatList
              data={data}
              keyExtractor={(item) => item.value}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={(_, height) => {
                setContentHeight(height);
              }}
              onScroll={(event) => {
                setScrollOffset(event.nativeEvent.contentOffset.y);
              }}
              scrollEventThrottle={16}
              onLayout={(event) => {
                // Measure the visible list itself, excluding its parent's padding.
                setContainerHeight(event.nativeEvent.layout.height);
              }}
              renderItem={({ item, index }) => {
                const isSelected = item.value === selectedValue;

                return (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={`${
                      index < data.length - 1 ? "mb-1" : ""
                    } min-h-10 flex-row items-center justify-between rounded-md px-5 py-3 ${
                      isSelected ? "bg-primaryGreen" : "bg-inputField"
                    }`}
                  >
                    <View className="flex-1">
                      <Text
                        className={`font-PlusJakartaSans-Regular text-xs ${
                          isSelected ? "text-white" : "text-primaryBlack"
                        }`}
                      >
                        {item.label}
                      </Text>

                      {/* {item.subLabel && (
                        <Text
                          className={`mt-1 font-PlusJakartaSans-Regular text-[10px] ${
                            isSelected ? "text-white" : "text-primaryGray"
                          }`}
                        >
                          {item.subLabel}
                        </Text>
                      )} */}
                    </View>

                    {/* {isSelected && (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    )} */}
                  </TouchableOpacity>
                );
              }}
            />
          </View>

          {/* Shared indicator follows the list's scroll position. */}
          <ScrollIndicator
            contentHeight={contentHeight}
            viewportHeight={containerHeight}
            scrollOffset={scrollOffset}
          />
        </View>
      </View>
    </Modal>
  );
};

export default CountryCurrencyPicker;
