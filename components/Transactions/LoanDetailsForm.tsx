import { useFormCurrency } from "@/hooks/useFormCurrency";
// Controlled Loan details, shared pickers, inline errors and a validated Next callback.
// The parent keyboard controller owns resizing; this body only reveals focused fields.
import CommonButton from "@/components/CommonButton";
import FieldEditIcon from "@/assets/icons/income/income-edit-field.svg";
import GroupedOptionPicker from "@/components/Transactions/GroupedOptionPicker";
import LoanTypeIcon from "@/components/Transactions/LoanTypeIcon";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import type { LoanDraft, LoanDraftChange, LoanFormErrors } from "@/types/Loan";
import { LOAN_CYCLE_OPTIONS, LOAN_TYPE_OPTIONS } from "@/utils/constants/loan";
import { formatDateOnly, parseDateOnly, toDateOnly } from "@/utils/date";
import { validateLoanDraft } from "@/utils/validators/loanValidator";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Field = keyof LoanDraft;
type InputField =
  | "loanName"
  | "totalLoanAmount"
  | "paidAmount"
  | "instalmentAmount"
  | "interestPercentage";
type DateField = "nextPaymentDate" | "endDate";
type PickerField = "loanType" | "installmentCycle" | DateField;
type Action =
  | { kind: "picker"; field: PickerField }
  | { kind: "error"; field: Field };
const FIELD_ORDER: Field[] = [
  "loanName",
  "loanType",
  "totalLoanAmount",
  "paidAmount",
  "instalmentAmount",
  "interestPercentage",
  "nextPaymentDate",
  "installmentCycle",
  "endDate",
];

export default function LoanDetailsForm({
  draft,
  onChange,
  isActive,
  onPickerOpenChange,
  onNext,
  variant = "add",
  submitLabel = "Next",
  submitting = false,
  originalNextPaymentDate,
  children,
}: {
  draft: LoanDraft;
  onChange: LoanDraftChange;
  isActive: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  onNext: () => void;
  variant?: "add" | "edit";
  submitLabel?: string;
  submitting?: boolean;
  originalNextPaymentDate?: string;
  children?: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  const currencyHint = useFormCurrency();
  const isEditing = variant === "edit";
  const inputs = useRef<Partial<Record<InputField, TextInput | null>>>({});
  const scroll = useRef<ScrollView>(null);
  const layouts = useRef<Partial<Record<Field, LayoutRectangle>>>({});
  const scrollY = useRef(0);
  const focused = useRef<InputField | null>(null);
  const pending = useRef<Action | null>(null);
  const frame = useRef<number | null>(null);
  const [errors, setErrors] = useState<LoanFormErrors>({});
  const [viewport, setViewport] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [picker, setPicker] = useState<{
    field: PickerField;
    anchor: LayoutRectangle;
  } | null>(null);
  const indicatorOffset = useSharedValue(0);

  const perform = useCallback(
    (action: Action) => {
      if (!isActive) return;
      const layout = layouts.current[action.field];
      if (!layout) return;
      if (action.kind === "error")
        scroll.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      else
        setPicker({
          field: action.field,
          anchor: { ...layout, y: layout.y - scrollY.current },
        });
    },
    [isActive],
  );
  const { schedule, cancel } = useLayoutSettledCallback(perform, viewport);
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

  const request = (action: Action) => {
    if (!isActive) return;
    closePicker();
    focused.current = null;
    if (Keyboard.isVisible()) {
      pending.current = action;
      Keyboard.dismiss();
    } else if (action.kind === "error") schedule(action);
    else perform(action);
  };

  const revealFocused = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (!isActive) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const layout = focused.current
        ? layouts.current[focused.current]
        : undefined;
      if (!layout || viewport <= 0) return;
      const top = scrollY.current;
      if (layout.y < top)
        scroll.current?.scrollTo({
          y: Math.max(0, layout.y - 8),
          animated: false,
        });
      else if (layout.y + layout.height > top + viewport - 12)
        scroll.current?.scrollTo({
          y: Math.max(0, layout.y + layout.height - viewport + 12),
          animated: false,
        });
    });
  }, [isActive, viewport]);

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

  const measure = (field: Field) => (event: LayoutChangeEvent) => {
    layouts.current[field] = event.nativeEvent.layout;
    if (focused.current === field) revealFocused();
  };
  const change: LoanDraftChange = (field, value) => {
    onChange(field, value);
    // Hidden values survive type switches; their old errors must not remain visible.
    setErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === "loanType"
        ? {
            paidAmount: undefined,
            instalmentAmount: undefined,
            interestPercentage: undefined,
          }
        : {}),
      ...(field === "totalLoanAmount" ? { paidAmount: undefined } : {}),
    }));
  };
  const next = () => {
    if (!isActive) return;
    const nextErrors = validateLoanDraft(draft, toDateOnly(new Date()), {
      allowPastPayment:
        isEditing && originalNextPaymentDate === draft.nextPaymentDate,
    });
    setErrors(nextErrors);
    const first = FIELD_ORDER.find((field) => nextErrors[field]);
    if (first) request({ kind: "error", field: first });
    else {
      Keyboard.dismiss();
      onNext();
    }
  };
  const input = (field: InputField, label: string, placeholder: string) => (
    <Fragment key={field}>
      {/* Direct ScrollView children keep measured Y positions in one coordinate space. */}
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
          keyboardType={field === "loanName" ? "default" : "decimal-pad"}
          returnKeyType="done"
          onChangeText={(value) => change(field, value)}
          onFocus={() => {
            closePicker();
            focused.current = field;
            revealFocused();
          }}
          onBlur={() => {
            if (focused.current === field) focused.current = null;
          }}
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
  const today = toDateOnly(new Date());
  const endMinimum =
    parseDateOnly(draft.nextPaymentDate) && draft.nextPaymentDate > today
      ? draft.nextPaymentDate
      : today;
  const dateField: DateField | null =
    picker?.field === "nextPaymentDate" || picker?.field === "endDate"
      ? picker.field
      : null;

  return (
    <View className="flex-1">
      <View
        className="flex-1"
        onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
      >
        <ScrollView
          ref={scroll}
          className="flex-1"
          contentContainerClassName="px-5 pb-6"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          scrollEnabled={picker === null}
          scrollEventThrottle={16}
          onLayout={revealFocused}
          onContentSizeChange={(_, height) => {
            setContentHeight(height);
            revealFocused();
          }}
          onScroll={(event) => {
            scrollY.current = event.nativeEvent.contentOffset.y;
            indicatorOffset.value = scrollY.current;
          }}
        >
          <Text className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
            Loan Details
          </Text>
          {input("loanName", "Loan Name *", "Loan name")}
          <TransactionSelectField
            label="Loan Type *"
            isEditing={isEditing}
            editIndicator="caret"
            value={
              LOAN_TYPE_OPTIONS.find((item) => item.id === draft.loanType)
                ?.name ?? ""
            }
            placeholder="Select loan type"
            errorMessage={errors.loanType}
            onLayout={measure("loanType")}
            onPress={() => request({ kind: "picker", field: "loanType" })}
          />
          {input("totalLoanAmount", "Loan Amount *", currencyHint.placeholder)}
          {draft.loanType === "instalment" ? (
            <>
              {input("paidAmount", "Paid (If any)", "Optional")}
              {input("instalmentAmount", "Installment Amount *", currencyHint.placeholder)}
            </>
          ) : (
            input("interestPercentage", "Interest Percentage *", "0%")
          )}
          <TransactionSelectField
            label="Next Installment Date *"
            isEditing={isEditing}
            value={formatDateOnly(draft.nextPaymentDate)}
            placeholder="dd-mm-yyyy"
            isDate
            errorMessage={errors.nextPaymentDate}
            onLayout={measure("nextPaymentDate")}
            onPress={() =>
              request({ kind: "picker", field: "nextPaymentDate" })
            }
          />
          <TransactionSelectField
            label="Installment Cycle *"
            isEditing={isEditing}
            editIndicator="caret"
            value={
              LOAN_CYCLE_OPTIONS.find(
                (item) => item.id === draft.installmentCycle,
              )?.name ?? ""
            }
            placeholder="Select installment cycle"
            errorMessage={errors.installmentCycle}
            onLayout={measure("installmentCycle")}
            onPress={() =>
              request({ kind: "picker", field: "installmentCycle" })
            }
          />
          <TransactionSelectField
            label="End Date"
            isEditing={isEditing}
            value={formatDateOnly(draft.endDate)}
            placeholder="Optional"
            isDate
            errorMessage={errors.endDate}
            onLayout={measure("endDate")}
            onPress={() => request({ kind: "picker", field: "endDate" })}
          />
          {draft.endDate !== "" && (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Clear optional loan end date"
              onPress={() => change("endDate", "")}
              className="min-h-11 justify-center self-start web:cursor-pointer"
            >
              <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen underline">
                Clear end date
              </Text>
            </ScalePressable>
          )}
          {children}
        </ScrollView>
        {!picker && (
          <ScrollIndicator
            contentHeight={contentHeight}
            viewportHeight={viewport}
            scrollOffset={0}
            animatedScrollOffset={indicatorOffset}
            proportional
            trackStyle={{ right: 2, width: 4 }}
          />
        )}
        {picker?.field === "loanType" && viewport > 0 && (
          <GroupedOptionPicker
            label="Loan type selector"
            sections={[
              {
                key: "types",
                title: "All Loan Types",
                data: LOAN_TYPE_OPTIONS,
              },
            ]}
            selectedName={
              LOAN_TYPE_OPTIONS.find((item) => item.id === draft.loanType)
                ?.name ?? ""
            }
            anchor={picker.anchor}
            viewportHeight={viewport}
            maxHeight={160}
            renderIcon={(option) => <LoanTypeIcon type={option.id} />}
            onSelect={(option) => change("loanType", option.id)}
            onClose={closePicker}
          />
        )}
        {picker?.field === "installmentCycle" && viewport > 0 && (
          <GroupedOptionPicker
            label="Loan installment cycle selector"
            sections={[
              {
                key: "cycles",
                title: "Installment Cycle",
                data: LOAN_CYCLE_OPTIONS,
              },
            ]}
            selectedName={
              LOAN_CYCLE_OPTIONS.find(
                (item) => item.id === draft.installmentCycle,
              )?.name ?? ""
            }
            anchor={picker.anchor}
            viewportHeight={viewport}
            maxHeight={244}
            onSelect={(option) => change("installmentCycle", option.id)}
            onClose={closePicker}
          />
        )}
        {picker && dateField && viewport > 0 && (
          <CalendarDatePicker
            key={dateField}
            value={draft[dateField]}
            anchor={picker.anchor}
            viewportHeight={viewport}
            minimumDate={
              parseDateOnly(dateField === "endDate" ? endMinimum : today) ??
              undefined
            }
            maximumDate={null}
            onApply={(value) => change(dateField, value)}
            onClose={closePicker}
          />
        )}
      </View>
      <View
        className="bg-white px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 24) }}
      >
        <CommonButton
          buttonText={submitLabel}
          disabledCondition1={submitting}
          onPressFunc={next}
        />
      </View>
    </View>
  );
}
