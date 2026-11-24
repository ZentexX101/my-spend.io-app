import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Displays payment methods in an anchored dropdown and updates the form selection.
import BankIcon from "@/assets/icons/transactions/payment-method-bank.svg";
import CashIcon from "@/assets/icons/transactions/payment-method-cash-list.svg";
import CreditCardIcon from "@/assets/icons/transactions/payment-method-credit-card.svg";
import CryptocurrencyIcon from "@/assets/icons/transactions/payment-method-cryptocurrency.svg";
import DebitCardIcon from "@/assets/icons/transactions/payment-method-debit-card.svg";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import type { PaymentMethodOption } from "@/types/Transaction";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import {
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";

const LOCAL_ICONS = {
  bank: BankIcon,
  cash: CashIcon,
  "credit-card": CreditCardIcon,
  "debit-card": DebitCardIcon,
  cryptocurrency: CryptocurrencyIcon,
};

const MAX_PICKER_HEIGHT = 247;

interface PaymentMethodIconProps {
  method: PaymentMethodOption;
}

// API images take priority; local SVGs keep their original 20×20 dimensions.
export function PaymentMethodIcon({ method }: PaymentMethodIconProps) {
  const initialBackground = useCustomInitialBackground(
    "Transaction",
    method,
    !method.imageUrl && !method.iconKey,
  );
  const Icon = method.iconKey ? LOCAL_ICONS[method.iconKey] : undefined;

  return (
    <View
      className="h-5 w-5 items-center justify-center rounded-full"
      style={{
        backgroundColor:
          !Icon && !method.imageUrl ? initialBackground : undefined,
      }}
    >
      {method.imageUrl ? (
        <Image
          source={{ uri: method.imageUrl }}
          contentFit="contain"
          style={{ width: 20, height: 20 }}
        />
      ) : Icon ? (
        <Icon />
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-white">
          {method.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

interface PaymentMethodPickerProps {
  anchor: LayoutRectangle;
  viewportHeight: number;
  methods: PaymentMethodOption[];
  selectedName: string;
  onSelect: (method: PaymentMethodOption) => void;
  onClose: () => void;
}

export default function PaymentMethodPicker({
  anchor,
  viewportHeight,
  methods,
  selectedName,
  onSelect,
  onClose,
}: PaymentMethodPickerProps) {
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

  // Keep the dropdown inside the form viewport, not underneath the footer.
  const fieldTop = Math.min(Math.max(anchor.y, 0), viewportHeight);
  const fieldBottom = Math.min(
    Math.max(anchor.y + anchor.height, 0),
    viewportHeight,
  );
  const spaceBelow = viewportHeight - fieldBottom;
  const openBelow = spaceBelow >= Math.min(MAX_PICKER_HEIGHT, fieldTop);
  const pickerHeight = Math.min(
    MAX_PICKER_HEIGHT,
    openBelow ? spaceBelow : fieldTop,
  );
  const pickerTop = openBelow ? fieldBottom : fieldTop - pickerHeight;
  const canScroll = listHeight > 0 && contentHeight > listHeight;

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 20 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close payment method selector"
        style={StyleSheet.absoluteFillObject}
        onPress={onClose}
      />

      <View
        className="absolute rounded-lg border border-inputFieldBorder bg-white shadow-lg shadow-primaryBlack/25"
        style={{
          top: pickerTop,
          left: anchor.x,
          width: anchor.width,
          height: pickerHeight,
        }}
      >
        <View className="flex-1 p-3">
          <Text className="mb-3 font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
            All Payment Method
          </Text>

          <View className="min-h-0 flex-1">
            <FlatList
              data={methods}
              extraData={selectedName}
              keyExtractor={(item) => item.id}
              className="flex-1"
              contentContainerStyle={{
                paddingRight: canScroll ? 12 : 0,
              }}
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
              ItemSeparatorComponent={() => <View className="h-1" />}
              ListEmptyComponent={
                <Text className="py-2 font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  No payment methods available.
                </Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.name === selectedName;

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    className={`min-h-9 flex-row items-center gap-2 rounded px-2 py-2 ${
                      isSelected ? "bg-inputField" : "bg-white"
                    }`}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                  >
                    <PaymentMethodIcon method={item} />

                    <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                      {item.name}
                    </Text>
                  </Pressable>
                );
              }}
            />

            {canScroll && (
              <View
                pointerEvents="none"
                className="absolute bottom-0 right-0 top-0 w-2 rounded-full bg-inputField"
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
      </View>
    </View>
  );
}
