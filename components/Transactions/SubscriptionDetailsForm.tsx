import { useFormCurrency } from "@/hooks/useFormCurrency";
import {
  useCatalogOptions,
  useCatalogDraftLock,
} from "@/providers/CatalogProvider";
// Subscription-only fields inside the shared keyboard-safe sheet and horizontal pager.
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import PaymentMethodPicker from "@/components/Transactions/PaymentMethodPicker";
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import FieldEditIcon from "@/assets/icons/income/income-edit-field.svg";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import type {
  SubscriptionDraft,
  SubscriptionDraftChange,
  SubscriptionFormErrors,
} from "@/types/Subscription";
import {
  BILLING_FREQUENCY_OPTIONS,
  MOST_USED_SUBSCRIPTION_CATEGORY_NAMES,
  SUBSCRIPTION_CATEGORY_OPTIONS as DEFAULT_SUBSCRIPTION_CATEGORY_OPTIONS,
} from "@/utils/constants/subscription";
import { PAYMENT_METHOD_OPTIONS as DEFAULT_PAYMENT_METHOD_OPTIONS } from "@/utils/constants/transaction";
import { formatDateOnly, parseDateOnly, toDateOnly } from "@/utils/date";
import { groupTransactionOptions } from "@/utils/transactionOptions";
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Keyboard,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
} from "react-native";
import { useSharedValue } from "react-native-reanimated";

type Field = Exclude<keyof SubscriptionDraft, "isAutoRenewal">;
type DateField = "startDate" | "nextBillingDate" | "endDate";
type PickerField =
  | "category"
  | "billingFrequency"
  | "paymentMethod"
  | DateField;
type Action =
  | { kind: "picker"; field: PickerField }
  | { kind: "error"; field: keyof SubscriptionFormErrors };

const DATE_FIELDS: { field: DateField; label: string }[] = [
  { field: "startDate", label: "Start Date *" },
  { field: "nextBillingDate", label: "Next Billing Date *" },
  { field: "endDate", label: "End Date" },
];
const FIELD_ORDER: (keyof SubscriptionFormErrors)[] = [
  "serviceName",
  "category",
  "amount",
  "billingFrequency",
  "startDate",
  "nextBillingDate",
  "endDate",
  "cardLastDigits",
];

export default function SubscriptionDetailsForm({
  draft,
  onChange,
  errors,
  validationAttempt,
  isActive,
  onPickerOpenChange,
  variant = "add",
  children,
}: {
  draft: SubscriptionDraft;
  onChange: SubscriptionDraftChange;
  errors: SubscriptionFormErrors;
  validationAttempt: number;
  isActive: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  variant?: "add" | "edit";
  children?: ReactNode;
}) {
  const SUBSCRIPTION_CATEGORY_OPTIONS = useCatalogOptions(
    "Subscription",
    DEFAULT_SUBSCRIPTION_CATEGORY_OPTIONS,
  );
  useCatalogDraftLock("Subscription", draft.category);
  const PAYMENT_METHOD_OPTIONS = useCatalogOptions(
    "Transaction",
    DEFAULT_PAYMENT_METHOD_OPTIONS,
  );
  useCatalogDraftLock("Transaction", draft.paymentMethod);
  const CATEGORY_SECTIONS = groupTransactionOptions(
    SUBSCRIPTION_CATEGORY_OPTIONS,
    MOST_USED_SUBSCRIPTION_CATEGORY_NAMES,
    "Most Used Categories",
    "All Categories",
  );
  const currencyHint = useFormCurrency();
  const isEditing = variant === "edit";
  const inputs = useRef<Partial<Record<Field, TextInput | null>>>({});
  const scrollRef = useRef<ScrollView>(null);
  const layouts = useRef<Partial<Record<Field, LayoutRectangle>>>({});
  const offset = useRef(0);
  const focused = useRef<Field | null>(null);
  const pending = useRef<Action | null>(null);
  const handledAttempt = useRef(0);
  const frame = useRef<number | null>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [picker, setPicker] = useState<{
    field: PickerField;
    anchor: LayoutRectangle;
  } | null>(null);
  const indicatorOffset = useSharedValue(0);

  const performAction = useCallback(
    (action: Action) => {
      if (!isActive) return;
      const layout = layouts.current[action.field];
      if (!layout) return;
      if (action.kind === "error") {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      } else {
        setPicker({
          field: action.field,
          anchor: { ...layout, y: layout.y - offset.current },
        });
      }
    },
    [isActive],
  );
  const { schedule, cancel } = useLayoutSettledCallback(
    performAction,
    viewportHeight,
  );
  const closePicker = useCallback(() => {
    pending.current = null;
    cancel();
    setPicker(null);
  }, [cancel]);

  useEffect(() => {
    onPickerOpenChange?.(picker !== null);
    return () => onPickerOpenChange?.(false);
  }, [picker, onPickerOpenChange]);
  useEffect(() => {
    if (!isActive) {
      focused.current = null;
      closePicker();
    }
  }, [isActive, closePicker]);

  const requestAction = useCallback(
    (action: Action) => {
      if (!isActive) return;
      closePicker();
      focused.current = null;
      if (Keyboard.isVisible()) {
        pending.current = action;
        Keyboard.dismiss();
      } else if (action.kind === "error") {
        schedule(action);
      } else {
        performAction(action);
      }
    },
    [closePicker, isActive, performAction, schedule],
  );

  const revealFocused = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (!isActive) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const layout = focused.current
        ? layouts.current[focused.current]
        : undefined;
      if (!layout || viewportHeight <= 0) return;
      const top = offset.current;
      if (layout.y < top)
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      else if (layout.y + layout.height > top + viewportHeight - 12) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y + layout.height - viewportHeight + 12),
          animated: false,
        });
      }
    });
  }, [isActive, viewportHeight]);
  useEffect(() => {
    revealFocused();
    const show = Keyboard.addListener("keyboardDidShow", revealFocused);
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      focused.current = null;
      const action = pending.current;
      pending.current = null;
      if (action && isActive) schedule(action);
    });
    return () => {
      show.remove();
      hide.remove();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [isActive, revealFocused, schedule]);
  useEffect(() => {
    if (handledAttempt.current === validationAttempt) return;
    handledAttempt.current = validationAttempt;
    const first = FIELD_ORDER.find((field) => errors[field]);
    if (first) requestAction({ kind: "error", field: first });
  }, [errors, validationAttempt, requestAction]);

  const measure = (field: Field) => (event: LayoutChangeEvent) => {
    layouts.current[field] = event.nativeEvent.layout;
    if (focused.current === field) revealFocused();
  };
  const open = (field: PickerField) => requestAction({ kind: "picker", field });
  const input = (
    field: "serviceName" | "amount" | "cardLastDigits",
    label: string,
    placeholder: string,
  ) => (
    <Fragment key={field}>
      <View
        onLayout={measure(field)}
        className={`min-h-[60px] rounded border bg-inputField px-2 py-3 ${isEditing ? "pr-12" : ""} ${errors[field] ? "border-validationError" : "mb-3 border-inputFieldBorder"}`}
      >
        <Text
          className={`mb-1 font-PlusJakartaSans-medium-500 ${isEditing ? "text-[13px]" : "text-[10px]"} ${errors[field] ? "text-validationError" : "text-primaryGray"}`}
        >
          {label}
        </Text>
        <TextInput
          ref={(node) => {
            inputs.current[field] = node;
          }}
          accessibilityLabel={label}
          accessibilityHint={errors[field]}
          value={draft[field]}
          placeholder={placeholder}
          keyboardType={
            field === "amount"
              ? "decimal-pad"
              : field === "cardLastDigits"
                ? "number-pad"
                : "default"
          }
          maxLength={field === "cardLastDigits" ? 3 : undefined}
          onChangeText={(value) =>
            onChange(
              field,
              field === "cardLastDigits" ? value.replace(/\D/g, "") : value,
            )
          }
          onFocus={() => {
            closePicker();
            focused.current = field;
            revealFocused();
          }}
          onBlur={() => {
            if (focused.current === field) focused.current = null;
          }}
          returnKeyType="done"
          className={`min-w-0 p-0 font-PlusJakartaSans-medium-500 ${isEditing ? "text-[15px]" : "text-sm"} text-primaryBlack placeholder:text-primaryGray`}
        />
        {isEditing && (
          <ScalePressable
            wrapperStyle={{
              position: "absolute",
              right: 4,
              top: 0,
              bottom: 0,
              width: 44,
            }}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${label.replace(/\s*\*$/, "")}`}
            onPress={() => inputs.current[field]?.focus()}
            className="h-full w-11 items-center justify-center web:cursor-pointer"
          >
            {({ pressed }) => (
              <FieldEditIcon
                accessible={false}
                color={pressed ? "#00A46B" : "#545454"}
              />
            )}
          </ScalePressable>
        )}
      </View>
      <FieldError message={errors[field]} />
    </Fragment>
  );
  const dateField =
    picker && DATE_FIELDS.find(({ field }) => field === picker.field)?.field;
  const today = toDateOnly(new Date());
  const nextMinimum =
    parseDateOnly(draft.startDate) && draft.startDate > today
      ? draft.startDate
      : today;
  const endMinimum = parseDateOnly(draft.startDate) ? draft.startDate : today;

  return (
    <View
      className="flex-1"
      onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        scrollEnabled={picker === null}
        scrollEventThrottle={16}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
          indicatorOffset.value = offset.current;
        }}
        onLayout={revealFocused}
        onContentSizeChange={(_, height) => {
          setContentHeight(height);
          revealFocused();
        }}
      >
        <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          Subscription Details
        </Text>
        {input("serviceName", "Service Name *", "Service name")}
        <TransactionSelectField
          label="Category *"
          isEditing={isEditing}
          value={draft.category}
          placeholder="Select category"
          errorMessage={errors.category}
          onLayout={measure("category")}
          onPress={() => open("category")}
        />
        {input("amount", "Subscription Amount *", currencyHint.placeholder)}
        <TransactionSelectField
          label="Billing Frequency *"
          isEditing={isEditing}
          value={
            BILLING_FREQUENCY_OPTIONS.find(
              (option) => option.id === draft.billingFrequency,
            )?.name ?? draft.billingFrequency
          }
          placeholder="Select frequency"
          errorMessage={errors.billingFrequency}
          onLayout={measure("billingFrequency")}
          onPress={() => open("billingFrequency")}
        />
        {DATE_FIELDS.map(({ field, label }) => (
          <TransactionSelectField
            key={field}
            isEditing={isEditing}
            label={label}
            value={formatDateOnly(draft[field])}
            placeholder={field === "endDate" ? "Optional" : "dd-mm-yyyy"}
            isDate
            errorMessage={errors[field]}
            onLayout={measure(field)}
            onPress={() => open(field)}
          />
        ))}
        {draft.endDate !== "" && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Clear optional end date"
            onPress={() => onChange("endDate", "")}
            className="mb-1 min-h-11 justify-center self-start web:cursor-pointer"
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen underline">
              Clear end date
            </Text>
          </ScalePressable>
        )}
        <TransactionSelectField
          label="Payment Method"
          isEditing={isEditing}
          value={draft.paymentMethod}
          placeholder="Select payment method"
          onLayout={measure("paymentMethod")}
          onPress={() => open("paymentMethod")}
        />
        {draft.paymentMethod === "Credit Card" &&
          input("cardLastDigits", "Last 3 digits of Card", "Optional")}
        {children}
      </ScrollView>
      {picker === null && (
        <ScrollIndicator
          contentHeight={contentHeight}
          viewportHeight={viewportHeight}
          scrollOffset={0}
          animatedScrollOffset={indicatorOffset}
          proportional
          trackStyle={{ right: 2, width: 4 }}
        />
      )}
      {picker?.field === "category" && viewportHeight > 0 && (
        <GroupedOptionPicker
          label="Subscription category selector"
          sections={CATEGORY_SECTIONS}
          selectedName={draft.category}
          anchor={picker.anchor}
          viewportHeight={viewportHeight}
          renderIcon={(category) => (
            <SubscriptionCategoryIcon category={category} />
          )}
          onSelect={(category) => onChange("category", category.name)}
          onClose={closePicker}
        />
      )}
      {picker?.field === "billingFrequency" && viewportHeight > 0 && (
        <GroupedOptionPicker
          label="Billing frequency selector"
          sections={[
            {
              key: "frequency",
              title: "Billing Frequency",
              data: BILLING_FREQUENCY_OPTIONS,
            },
          ]}
          selectedName={
            BILLING_FREQUENCY_OPTIONS.find(
              (option) => option.id === draft.billingFrequency,
            )?.name ?? draft.billingFrequency
          }
          anchor={picker.anchor}
          viewportHeight={viewportHeight}
          maxHeight={244}
          onSelect={(option) => onChange("billingFrequency", option.id)}
          onClose={closePicker}
        />
      )}
      {picker?.field === "paymentMethod" && viewportHeight > 0 && (
        <PaymentMethodPicker
          methods={PAYMENT_METHOD_OPTIONS}
          selectedName={draft.paymentMethod}
          anchor={picker.anchor}
          viewportHeight={viewportHeight}
          onSelect={(method) => onChange("paymentMethod", method.name)}
          onClose={closePicker}
        />
      )}
      {picker && dateField && viewportHeight > 0 && (
        <CalendarDatePicker
          key={dateField}
          value={draft[dateField]}
          anchor={picker.anchor}
          viewportHeight={viewportHeight}
          minimumDate={
            dateField === "startDate"
              ? undefined
              : (parseDateOnly(
                  dateField === "endDate" ? endMinimum : nextMinimum,
                ) ?? undefined)
          }
          maximumDate={null}
          onApply={(value) => onChange(dateField, value)}
          onClose={closePicker}
        />
      )}
    </View>
  );
}
