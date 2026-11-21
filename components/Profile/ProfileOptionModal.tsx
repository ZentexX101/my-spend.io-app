import LoadingPulse from "@/components/ui/LoadingPulse";
// Profile picker with FlashList and a matching skeleton while content prepares.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import {
  FlashList,
  type FlashListRef,
  type ListRenderItemInfo,
} from "@shopify/flash-list";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Option = {
  value: string;
  label: string;
};

type Props = {
  title: string;
  options: Option[];
  selectedValue: string;
  onClose: () => void;
  onSelect: (value: string) => void;
};

type Measurements = {
  viewport: number;
  content: number;
};

const AnimatedOptionList = Animated.createAnimatedComponent(FlashList<Option>);

const LIST_STYLE = { flex: 1 };
const SCROLL_POSITION_OPTIONS = { disabled: true };
const optionKey = (item: Option) => item.value;

function PickerSkeleton({ rowHeight }: { rowHeight: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing selection"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={StyleSheet.absoluteFillObject}
      className="overflow-hidden bg-white"
    >
      <LoadingPulse style={{ flex: 1 }}>
        <View className="mb-3 min-h-6 justify-center">
          <View className="h-4 w-36 rounded bg-inputField" />
        </View>

        <View className="mb-3 h-11 rounded border border-inputFieldBorder bg-inputField" />

        <View className="flex-1 overflow-hidden">
          {Array.from({ length: 8 }, (_, index) => (
            <View
              key={index}
              style={{ height: rowHeight }}
              className="justify-center border-b border-inputFieldBorder pl-2 pr-5"
            >
              <View
                className="h-4 rounded bg-inputField"
                style={{ width: index % 2 === 0 ? "65%" : "45%" }}
              />
            </View>
          ))}
        </View>
      </LoadingPulse>
    </View>
  );
}

const OptionRow = memo(function OptionRow({
  option,
  selected,
  height,
  onSelect,
}: {
  option: Option;
  selected: boolean;
  height: number;
  onSelect: (value: string) => void;
}) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={option.label}
      accessibilityState={{ selected }}
      onPress={() => onSelect(option.value)}
      style={{ height }}
      className="justify-center border-b border-inputFieldBorder pl-2 pr-5 web:cursor-pointer"
    >
      {({ pressed }) => (
        <View className="flex-row items-center gap-2">
          <Text
            numberOfLines={2}
            style={{ lineHeight: 20 }}
            className={`min-w-0 flex-1 font-PlusJakartaSans-Regular text-sm ${
              pressed || selected ? "text-primaryGreen" : "text-primaryBlack"
            }`}
          >
            {option.label}
          </Text>

          {selected && (
            <Text
              accessible={false}
              className="font-PlusJakartaSans-SemiBold text-sm text-primaryGreen"
            >
              ✓
            </Text>
          )}
        </View>
      )}
    </ScalePressable>
  );
});

export default function ProfileOptionModal({
  title,
  options,
  selectedValue,
  onClose,
  onSelect,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight, fontScale } = useWindowDimensions();

  const [query, setQuery] = useState("");
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [listLoaded, setListLoaded] = useState(false);
  const [indicatorMeasurements, setIndicatorMeasurements] =
    useState<Measurements | null>(null);
  const [revealed, setRevealed] = useState(false);

  const listRef = useRef<FlashListRef<Option>>(null);
  const closingRef = useRef(false);
  const offset = useSharedValue(0);

  // Reserve two lines, including larger accessibility text.
  const rowHeight = Math.max(56, Math.ceil(40 * fontScale + 16));
  const usableHeight = Math.max(
    0,
    windowHeight - insets.top - insets.bottom - 32,
  );
  const modalHeight = Math.min(560, Math.max(320, usableHeight * 0.72));

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();

    return search
      ? options.filter((option) => option.label.toLowerCase().includes(search))
      : options;
  }, [options, query]);

  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });

  const reportIndicatorReady = useCallback(() => {
    setIndicatorMeasurements((previous) =>
      previous?.viewport === viewportHeight &&
      previous.content === contentHeight
        ? previous
        : {
            viewport: viewportHeight,
            content: contentHeight,
          },
    );
  }, [viewportHeight, contentHeight]);

  const reportListLoaded = useCallback(() => {
    setListLoaded(true);
  }, []);

  useEffect(() => {
    if (
      revealed ||
      !listLoaded ||
      viewportHeight <= 0 ||
      contentHeight <= 0 ||
      indicatorMeasurements?.viewport !== viewportHeight ||
      indicatorMeasurements.content !== contentHeight ||
      closingRef.current
    ) {
      return;
    }

    // Reveal once; searching and keyboard changes do not restart the skeleton.
    setRevealed(true);
  }, [
    revealed,
    listLoaded,
    viewportHeight,
    contentHeight,
    indicatorMeasurements,
  ]);

  const close = useCallback(() => {
    if (closingRef.current) return;

    closingRef.current = true;
    Keyboard.dismiss();
    onClose();
  }, [onClose]);

  const select = useCallback(
    (value: string) => {
      if (closingRef.current) return;

      closingRef.current = true;
      Keyboard.dismiss();
      onSelect(value);
    },
    [onSelect],
  );

  const search = (value: string) => {
    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
    offset.value = 0;
    setQuery(value);
  };

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Option>) => (
      <OptionRow
        option={item}
        selected={item.value === selectedValue}
        height={rowHeight}
        onSelect={select}
      />
    ),
    [rowHeight, selectedValue, select],
  );

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1 items-center justify-center"
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
          paddingLeft: insets.left + 16,
          paddingRight: insets.right + 16,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel selection"
          onPress={close}
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: "rgba(0,0,0,0.35)" },
          ]}
        />

        <View
          accessibilityViewIsModal
          className="rounded-xl bg-white p-4"
          style={{
            width: "100%",
            maxWidth: 480,
            height: modalHeight,
            maxHeight: "100%",
            flexShrink: 1,
          }}
        >
          {/* Both states occupy the same body, keeping the card size stable. */}
          <View className="flex-1" style={{ minHeight: 0 }}>
            <View
              className="flex-1"
              style={{
                minHeight: 0,
                opacity: revealed ? 1 : 0,
              }}
              pointerEvents={revealed ? "auto" : "none"}
              accessibilityElementsHidden={!revealed}
              importantForAccessibility={
                revealed ? "auto" : "no-hide-descendants"
              }
            >
              <Text
                accessibilityRole="header"
                className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
              >
                {title}
              </Text>

              <TextInput
                value={query}
                onChangeText={search}
                accessibilityLabel={`Search ${title.toLowerCase()}`}
                placeholder="Search"
                placeholderTextColor="#545454"
                autoCorrect={false}
                autoCapitalize="none"
                className="mb-3 min-h-11 rounded border border-inputFieldBorder bg-inputField px-3 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
              />

              <View
                className="flex-1"
                style={{ minHeight: 0 }}
                onLayout={(event) => {
                  const height = event.nativeEvent.layout.height;
                  setViewportHeight((previous) =>
                    previous === height ? previous : height,
                  );
                }}
              >
                <AnimatedOptionList
                  ref={listRef}
                  style={LIST_STYLE}
                  data={filtered}
                  keyExtractor={optionKey}
                  renderItem={renderItem}
                  extraData={selectedValue}
                  maintainVisibleContentPosition={SCROLL_POSITION_OPTIONS}
                  drawDistance={400}
                  onLoad={reportListLoaded}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  onScroll={onScroll}
                  scrollEventThrottle={16}
                  onContentSizeChange={(_, height) => {
                    setContentHeight((previous) =>
                      previous === height ? previous : height,
                    );
                  }}
                  ListEmptyComponent={
                    <Text className="py-4 font-PlusJakartaSans-Regular text-sm text-primaryGray">
                      No matching options.
                    </Text>
                  }
                />

                <ScrollIndicator
                  scrollOffset={0}
                  animatedScrollOffset={offset}
                  thumbHeight={40}
                  proportional={false}
                  viewportHeight={viewportHeight}
                  contentHeight={contentHeight}
                  onReady={reportIndicatorReady}
                />
              </View>
            </View>

            {!revealed && <PickerSkeleton rowHeight={rowHeight} />}
          </View>

          {/* Keep cancellation usable while the list prepares. */}
          <View className="pt-3">
            <CommonButton
              buttonText="Cancel"
              size="compact"
              variant="secondary"
              onPressFunc={close}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
