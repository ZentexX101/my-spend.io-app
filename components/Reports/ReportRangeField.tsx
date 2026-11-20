// Reuses the shared option picker for independent report date ranges.
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import FilterOptionPicker from "@/components/ui/FilterOptionPicker";
import ScalePressable from "@/components/ui/ScalePressable";
import { REPORT_RANGES, type ReportRange } from "@/utils/reports";
import { useCallback, useEffect, useState } from "react";
import { Modal, Text, View, useWindowDimensions } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ReportRangeField({
  title,
  value,
  active,
  allowLifetime = true,
  kind = "category",
  onChange,
}: {
  title: string;
  value: ReportRange;
  active: boolean;
  allowLifetime?: boolean;
  kind?: "category" | "chart" | "expensePie";
  onChange: (value: ReportRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!active) close();
  }, [active, close]);

  const options = REPORT_RANGES.filter(
    (option) =>
      (allowLifetime || option.value !== "lifetime") &&
      (kind !== "chart" || option.value !== "thisMonthVsLastMonth") &&
      (kind !== "expensePie" ||
        !["7", "15", "thisMonthVsLastMonth"].includes(option.value)),
  );
  const label =
    REPORT_RANGES.find((option) => option.value === value)?.label ?? "";

  return (
    <>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${label}`}
        accessibilityState={{ expanded: open, disabled: !active }}
        disabled={!active}
        onPress={() => setOpen(true)}
        className="min-h-11 flex-row items-center gap-2 rounded-md border border-inputFieldBorder bg-white px-3 py-2 web:cursor-pointer"
      >
        {({ pressed }) => (
          <>
            <Text className="font-PlusJakartaSans-Regular text-[11px] text-primaryBlack">
              {label}
            </Text>
            <IncomeIcon
              name="chevron-down"
              size={14}
              className={pressed ? "text-primaryGreen" : "text-primaryGray"}
            />
          </>
        )}
      </ScalePressable>

      <Modal
        visible={open && active}
        transparent
        statusBarTranslucent
        animationType={reduceMotion ? "none" : "fade"}
        supportedOrientations={["portrait", "landscape"]}
        onRequestClose={close}
      >
        <View className="flex-1">
          <FilterOptionPicker
            title={title}
            options={options.map((option) => ({
              id: option.value,
              label: option.label,
              value: option.value,
            }))}
            selectedValues={[value]}
            multiple={false}
            anchor={{
              x: width / 2,
              y: top + (height - top - bottom) / 2,
              width: 0,
              height: 0,
            }}
            viewport={{ width, height }}
            bottomClearance={bottom}
            onClose={close}
            onSelect={(next) => {
              const option = options.find((item) => item.value === next);
              if (!option) return;

              onChange(option.value);
              close();
            }}
          />
        </View>
      </Modal>
    </>
  );
}
