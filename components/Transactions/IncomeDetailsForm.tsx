// Collects income details, manages the Source dropdown,
// and keeps the optional Notes input visible during keyboard changes.
import CashIcon from "@/assets/icons/transactions/payment-method-cash.svg";
import IncomeSourcePicker, {
  IncomeSourceIcon,
} from "@/components/Transactions/IncomeSourcePicker";
import type { IncomeDraft } from "@/types/Transaction";
import {
  INCOME_SOURCE_OPTIONS,
  MOST_USED_INCOME_SOURCE_NAMES,
} from "@/utils/constants/transaction";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
} from "react-native";

interface IncomeDetailsFormProps {
  draft: IncomeDraft;
  onChange: (field: keyof IncomeDraft, value: string) => void;
  onSelectField: (fieldLabel: string) => void;
}

interface SelectFieldProps {
  label: string;
  value: string;
  placeholder: string;
  leadingIcon?: ReactNode;
  isDate?: boolean;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}

function SelectField({
  label,
  value,
  placeholder,
  leadingIcon,
  isDate = false,
  onPress,
  onLayout,
}: SelectFieldProps) {
  return (
    <Pressable
      accessibilityRole="button"
      className="mb-3 min-h-[60px] flex-row items-center rounded border border-inputFieldBorder bg-inputField px-2 py-3"
      onPress={onPress}
      onLayout={onLayout}
    >
      <View className="flex-1">
        <Text className="mb-1 font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          {label}
        </Text>

        <View className="flex-row items-center gap-1">
          {leadingIcon}

          <Text
            className={`flex-1 font-PlusJakartaSans-Regular text-sm ${
              value || isDate ? "text-primaryBlack" : "text-primaryGray"
            }`}
            numberOfLines={1}
          >
            {value || placeholder}
          </Text>
        </View>
      </View>

      <MaterialCommunityIcons
        name={isDate ? "calendar-month-outline" : "chevron-down"}
        size={isDate ? 16 : 14}
        color="#545454"
      />
    </Pressable>
  );
}

export default function IncomeDetailsForm({
  draft,
  onChange,
  onSelectField,
}: IncomeDetailsFormProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [sourceAnchor, setSourceAnchor] = useState<LayoutRectangle | null>(
    null,
  );

  const scrollViewRef = useRef<ScrollView>(null);
  const notesFocusedRef = useRef(false);
  const sourceLayoutRef = useRef<LayoutRectangle | null>(null);
  const scrollOffsetRef = useRef(0);
  const pendingSourceOpenRef = useRef(false);

  const selectedSource = INCOME_SOURCE_OPTIONS.find(
    (source) => source.name === draft.source,
  );

  // Converts the field's content position into its visible body position.
  const showSourcePicker = useCallback(() => {
    const layout = sourceLayoutRef.current;
    if (!layout) return;

    setSourceAnchor({
      ...layout,
      y: layout.y - scrollOffsetRef.current,
    });
  }, []);

  const closeSourcePicker = useCallback(() => {
    setSourceAnchor(null);
  }, []);

  const openSourcePicker = () => {
    if (Keyboard.isVisible()) {
      pendingSourceOpenRef.current = true;
      notesFocusedRef.current = false;
      Keyboard.dismiss();
      return;
    }

    showSourcePicker();
  };

  // Repeats scrolling after keyboard/layout events instead of using a timer.
  const revealNotes = useCallback(() => {
    if (!notesFocusedRef.current) return;

    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: false });
    });
  }, []);

  useEffect(() => {
    const showSubscription = Keyboard.addListener(
      "keyboardDidShow",
      revealNotes,
    );

    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      if (!pendingSourceOpenRef.current) return;

      pendingSourceOpenRef.current = false;

      // Position the dropdown after the keyboard begins restoring the form.
      requestAnimationFrame(showSourcePicker);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [revealNotes, showSourcePicker]);

  return (
    <View
      className="flex-1"
      onLayout={(event) => {
        setViewportHeight(event.nativeEvent.layout.height);
      }}
    >
      <ScrollView
        ref={scrollViewRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={sourceAnchor === null}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
        }}
        onLayout={revealNotes}
        onContentSizeChange={revealNotes}
      >
        <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          Income Details
        </Text>

        <View className="mb-3 min-h-[60px] rounded border border-inputFieldBorder bg-inputField px-2 py-3">
          <Text className="mb-1 font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
            Amount *
          </Text>

          <TextInput
            className="p-0 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
            keyboardType="decimal-pad"
            placeholder="$0"
            placeholderTextColor="#545454"
            value={draft.amount}
            onChangeText={(value) => onChange("amount", value)}
          />
        </View>

        <SelectField
          label="Date *"
          value={draft.date}
          placeholder="dd-mm-yyyy"
          isDate
          onPress={() => onSelectField("Date picker")}
        />

        <SelectField
          label="Source *"
          value={draft.source}
          placeholder="Select source"
          onLayout={(event) => {
            sourceLayoutRef.current = event.nativeEvent.layout;
          }}
          onPress={openSourcePicker}
          leadingIcon={
            selectedSource ? (
              <IncomeSourceIcon source={selectedSource} size={16} />
            ) : undefined
          }
        />

        <SelectField
          label="Payment Method"
          value={draft.paymentMethod}
          placeholder="Select payment method"
          onPress={() => onSelectField("Payment method selector")}
          leadingIcon={<CashIcon />}
        />

        <Pressable
          accessibilityRole="button"
          className="items-end py-1"
          onPress={() => setShowNotes((currentValue) => !currentValue)}
        >
          <Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack underline">
            {showNotes ? "Hide Input Field" : "Additional Input Field"}
          </Text>
        </Pressable>

        {showNotes && (
          <View className="mt-2 min-h-[80px] rounded border border-inputFieldBorder bg-inputField px-2 py-3">
            <Text className="mb-1 font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
              Notes
            </Text>

            <TextInput
              className="min-h-[40px] p-0 font-PlusJakartaSans-Regular text-sm text-primaryBlack"
              multiline
              placeholder="Optional"
              placeholderTextColor="#545454"
              textAlignVertical="top"
              value={draft.notes}
              onChangeText={(value) => onChange("notes", value)}
              onFocus={() => {
                notesFocusedRef.current = true;
                revealNotes();
              }}
              onBlur={() => {
                notesFocusedRef.current = false;
              }}
            />
          </View>
        )}
      </ScrollView>

      {sourceAnchor && viewportHeight > 0 && (
        <IncomeSourcePicker
          anchor={sourceAnchor}
          viewportHeight={viewportHeight}
          sources={INCOME_SOURCE_OPTIONS}
          mostUsedNames={MOST_USED_INCOME_SOURCE_NAMES}
          selectedName={draft.source}
          onSelect={(source) => onChange("source", source.name)}
          onClose={closeSourcePicker}
        />
      )}
    </View>
  );
}
