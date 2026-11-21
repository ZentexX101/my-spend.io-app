import { useFormCurrency } from "@/hooks/useFormCurrency";
import { useCatalogOptions, useCatalogDraftLock } from "@/providers/CatalogProvider";
// Product Details body: shared selectors, bounded pickers and keyboard-safe inputs.
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import PaymentMethodPicker from "@/components/Transactions/PaymentMethodPicker";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useSharedValue } from "react-native-reanimated";
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import FieldEditIcon from "@/assets/icons/income/income-edit-field.svg";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import type {
  ProductDraft,
  ProductDraftChange,
  ProductFormErrors,
} from "@/types/Product";
import {
  MOST_USED_PRODUCT_CATEGORY_NAMES,
  PRODUCT_CATEGORY_OPTIONS as DEFAULT_PRODUCT_CATEGORY_OPTIONS,
} from "@/utils/constants/product";
import { PAYMENT_METHOD_OPTIONS as DEFAULT_PAYMENT_METHOD_OPTIONS } from "@/utils/constants/transaction";
import { groupTransactionOptions } from "@/utils/transactionOptions";
import { formatDateOnly, parseDateOnly } from "@/utils/date";
import { isProductCardMethod } from "@/utils/validators/productValidator";
import {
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
  type TextInputProps,
} from "react-native";

type Field = keyof ProductDraft;
type PickerField =
  | "category"
  | "paymentMethod"
  | "warrantyStartDate"
  | "warrantyEndDate";

type PendingAction =
  | { kind: "picker"; field: PickerField }
  | { kind: "error"; field: keyof ProductFormErrors };



function ProductInput({
  label,
  error,
  onFieldLayout,
  isEditing = false,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  onFieldLayout: (event: LayoutChangeEvent) => void;
  isEditing?: boolean;
}) {
  const inputRef = useRef<TextInput>(null);
  return (
    <>
      <View
        onLayout={onFieldLayout}
        className={`min-h-[60px] rounded border bg-inputField px-2 py-3 ${isEditing ? "pr-12" : ""} ${
          error ? "border-validationError" : "mb-3 border-inputFieldBorder"
        }`}
      >
        <Text
          className={`mb-1 font-PlusJakartaSans-medium-500 ${isEditing ? "text-[13px]" : "text-[10px]"} ${
            error ? "text-validationError" : "text-primaryGray"
          }`}
        >
          {label}
        </Text>

        <TextInput
          {...props}
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={error}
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
            className="h-full w-11 items-center justify-center web:cursor-pointer"
            accessibilityRole="button"
            accessibilityLabel={`Edit ${label.replace(/\s*\*$/, "")}`}
            onPress={() => inputRef.current?.focus()}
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

      <FieldError message={error} />
    </>
  );
}

export default function ProductDetailsForm({
  draft,
  errors,
  validationAttempt,
  onChange,
  isActive = true,
  onPickerOpenChange,
  variant = "add",
  children,
}: {
  draft: ProductDraft;
  errors: ProductFormErrors;
  validationAttempt: number;
  onChange: ProductDraftChange;
  isActive?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  variant?: "add" | "edit";
  children?: ReactNode;
}) {
  const PRODUCT_CATEGORY_OPTIONS = useCatalogOptions("Product", DEFAULT_PRODUCT_CATEGORY_OPTIONS);
  useCatalogDraftLock("Product", draft.category);
  const PAYMENT_METHOD_OPTIONS = useCatalogOptions("Transaction", DEFAULT_PAYMENT_METHOD_OPTIONS);
  useCatalogDraftLock("Transaction", draft.paymentMethod);
const CATEGORY_SECTIONS = groupTransactionOptions(
  PRODUCT_CATEGORY_OPTIONS,
  MOST_USED_PRODUCT_CATEGORY_NAMES,
  "Most Used Categories",
  "All Categories",
);
  const currencyHint = useFormCurrency();
  const isEditing = variant === "edit";
  const scrollRef = useRef<ScrollView>(null);
  const layouts = useRef<Partial<Record<Field, LayoutRectangle>>>({});
  const offset = useRef(0);
  const focused = useRef<Field | null>(null);
  const pending = useRef<PendingAction | null>(null);
  const handledAttempt = useRef(0);

  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const indicatorOffset = useSharedValue(0);
  const [picker, setPicker] = useState<{
    field: PickerField;
    anchor: LayoutRectangle;
  } | null>(null);

  // Lock horizontal paging while a Product picker is open.
  useEffect(() => {
    onPickerOpenChange?.(picker !== null);

    return () => onPickerOpenChange?.(false);
  }, [picker, onPickerOpenChange]);
  const performAction = useCallback((action: PendingAction) => {
    const layout = layouts.current[action.field];
    if (!layout) return;

    if (action.kind === "error") {
      scrollRef.current?.scrollTo({
        y: Math.max(0, layout.y - 8),
        animated: false,
      });
      return;
    }

    setPicker({
      field: action.field,
      anchor: { ...layout, y: layout.y - offset.current },
    });
  }, []);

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
    if (!isActive) {
      focused.current = null;
      closePicker();
    }
  }, [isActive, closePicker]);

  const requestAction = useCallback(
    (action: PendingAction) => {
      closePicker();
      focused.current = null;

      if (Keyboard.isVisible()) {
        pending.current = action;
        Keyboard.dismiss();
      } else if (action.kind === "error") {
        // Inline validation messages need to participate in layout first.
        schedule(action);
      } else {
        performAction(action);
      }
    },
    [closePicker, performAction, schedule],
  );

  const revealFocusedField = useCallback(() => {
    requestAnimationFrame(() => {
      const field = focused.current;
      const layout = field ? layouts.current[field] : undefined;
      if (!layout || viewportHeight <= 0) return;

      if (layout.y < offset.current) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      } else if (
        layout.y + layout.height >
        offset.current + viewportHeight - 12
      ) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, layout.y + layout.height - viewportHeight + 12),
          animated: false,
        });
      }
    });
  }, [viewportHeight]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", revealFocusedField);
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      const action = pending.current;
      pending.current = null;
      if (action) schedule(action);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, [revealFocusedField, schedule]);

  useEffect(() => {
    revealFocusedField();
  }, [revealFocusedField]);

  useEffect(() => {
    if (handledAttempt.current === validationAttempt) return;
    handledAttempt.current = validationAttempt;

    const first = (
      [
        "name",
        "price",
        "category",
        "cardLastDigits",
        "warrantyStartDate",
        "warrantyEndDate",
      ] as const
    ).find((field) => errors[field]);

    if (first) requestAction({ kind: "error", field: first });
  }, [validationAttempt, errors, requestAction]);

  const measure = (field: Field) => (event: LayoutChangeEvent) => {
    layouts.current[field] = event.nativeEvent.layout;
    if (focused.current === field) revealFocusedField();
  };

  const focus = (field: Field) => () => {
    closePicker();
    focused.current = field;
    revealFocusedField();
  };

  const blur = () => {
    focused.current = null;
  };

  const open = (field: PickerField) => requestAction({ kind: "picker", field });

  const selectDate = (value: string) => {
    if (
      picker?.field === "warrantyStartDate" ||
      picker?.field === "warrantyEndDate"
    ) {
      onChange(picker.field, value);
    }
  };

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
          if (isEditing) indicatorOffset.value = offset.current;
        }}
        onLayout={revealFocusedField}
        onContentSizeChange={(_width, height) => {
          if (isEditing) setContentHeight(height);
          revealFocusedField();
        }}
      >
        <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          Product Details
        </Text>

        <ProductInput
          isEditing={isEditing}
          label="Product Name *"
          placeholder="Product name"
          value={draft.name}
          error={errors.name}
          onFieldLayout={measure("name")}
          onChangeText={(value) => onChange("name", value)}
          onFocus={focus("name")}
          onBlur={blur}
          returnKeyType="done"
        />

        <ProductInput
          isEditing={isEditing}
          label="Purchase Price *"
          placeholder={currencyHint.placeholder}
          keyboardType="decimal-pad"
          value={draft.price}
          error={errors.price}
          onFieldLayout={measure("price")}
          onChangeText={(value) => onChange("price", value)}
          onFocus={focus("price")}
          onBlur={blur}
        />

        <TransactionSelectField
          isEditing={isEditing}
          label="Category *"
          placeholder="Select category"
          value={draft.category}
          errorMessage={errors.category}
          onLayout={measure("category")}
          onPress={() => open("category")}
        />

        <ProductInput
          isEditing={isEditing}
          label="Shop Details"
          placeholder="Optional"
          value={draft.shopDetails}
          onFieldLayout={measure("shopDetails")}
          onChangeText={(value) => onChange("shopDetails", value)}
          onFocus={focus("shopDetails")}
          onBlur={blur}
          returnKeyType="done"
        />

        <TransactionSelectField
          isEditing={isEditing}
          label="Payment Method"
          placeholder="Select payment method"
          value={draft.paymentMethod}
          onLayout={measure("paymentMethod")}
          onPress={() => open("paymentMethod")}
        />

        {isProductCardMethod(draft.paymentMethod) && (
          <ProductInput
            isEditing={isEditing}
            label="Last 3 or 4 digits of Card"
            placeholder="Optional"
            keyboardType="number-pad"
            maxLength={4}
            value={draft.cardLastDigits}
            error={errors.cardLastDigits}
            onFieldLayout={measure("cardLastDigits")}
            onChangeText={(value) => onChange("cardLastDigits", value)}
            onFocus={focus("cardLastDigits")}
            onBlur={blur}
          />
        )}

        <TransactionSelectField
          isEditing={isEditing}
          label="Warranty Start Date *"
          placeholder="dd-mm-yyyy"
          value={formatDateOnly(draft.warrantyStartDate)}
          isDate
          errorMessage={errors.warrantyStartDate}
          onLayout={measure("warrantyStartDate")}
          onPress={() => open("warrantyStartDate")}
        />

        <TransactionSelectField
          isEditing={isEditing}
          label="Warranty End Date *"
          placeholder="dd-mm-yyyy"
          value={formatDateOnly(draft.warrantyEndDate)}
          isDate
          errorMessage={errors.warrantyEndDate}
          onLayout={measure("warrantyEndDate")}
          onPress={() => open("warrantyEndDate")}
        />

        {!isEditing && (
          <ScalePressable
            accessibilityRole="checkbox"
            accessibilityLabel="Add this product purchase to expenses"
            accessibilityState={{ checked: draft.addToExpense }}
            onPress={() => onChange("addToExpense", !draft.addToExpense)}
            className="min-h-11 flex-row items-center gap-2 web:cursor-pointer"
          >
            <View
              className={`h-4 w-4 items-center justify-center rounded-sm border ${
                draft.addToExpense
                  ? "border-primaryGreen bg-primaryGreen"
                  : "border-primaryGray bg-white"
              }`}
            >
              {draft.addToExpense && (
                <IncomeIcon name="checkmark" size={12} className="text-white" />
              )}
            </View>
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
              Add To Expense
            </Text>
          </ScalePressable>
        )}
        {children}
      </ScrollView>

      {isEditing && picker === null && (
        <ScrollIndicator
          contentHeight={contentHeight}
          viewportHeight={viewportHeight}
          scrollOffset={0}
          animatedScrollOffset={indicatorOffset}
          proportional
          thumbHeight={40}
          trackStyle={{ right: 2, width: 4 }}
        />
      )}

      {picker?.field === "category" && viewportHeight > 0 && (
        <GroupedOptionPicker
          label="Product category selector"
          sections={CATEGORY_SECTIONS}
          selectedName={draft.category}
          anchor={picker.anchor}
          viewportHeight={viewportHeight}
          renderIcon={(category) => <ProductCategoryIcon category={category} />}
          onSelect={(category) => onChange("category", category.name)}
          onClose={closePicker}
        />
      )}

      {picker?.field === "paymentMethod" && viewportHeight > 0 && (
        <PaymentMethodPicker
          methods={PAYMENT_METHOD_OPTIONS}
          selectedName={draft.paymentMethod}
          anchor={picker.anchor}
          viewportHeight={viewportHeight}
          onSelect={(method) => {
            onChange("paymentMethod", method.name);
            if (!isProductCardMethod(method.name)) {
              onChange("cardLastDigits", "");
            }
          }}
          onClose={closePicker}
        />
      )}

      {(picker?.field === "warrantyStartDate" ||
        picker?.field === "warrantyEndDate") &&
        viewportHeight > 0 && (
          <CalendarDatePicker
            key={picker.field}
            anchor={picker.anchor}
            viewportHeight={viewportHeight}
            value={draft[picker.field]}
            minimumDate={
              picker.field === "warrantyEndDate"
                ? isEditing
                  ? (parseDateOnly(draft.warrantyStartDate) ?? undefined)
                  : new Date()
                : undefined
            }
            maximumDate={
              picker.field === "warrantyStartDate" ? new Date() : null
            }
            onApply={selectDate}
            onClose={closePicker}
          />
        )}
    </View>
  );
}
