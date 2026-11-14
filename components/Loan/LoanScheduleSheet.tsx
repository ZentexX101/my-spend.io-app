// Figma 234:3504: private checkbox draft over explicitly labelled demo schedule rows.
import CommonButton from "@/components/CommonButton";
import IncomeIconButton, {
  IncomeIcon,
} from "@/components/Income/IncomeIconButton";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useLoanPreview } from "@/hooks/useLoanPreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { LoanEntry } from "@/types/Loan";
import { parseDateOnly } from "@/utils/date";
import { formatIncomeAmount } from "@/utils/income";
import { getLoanChannels } from "@/utils/loan";
import {
  createLoanSchedulePreview,
  hasLoanScheduleChanges,
} from "@/utils/loanSchedulePreview";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function ScheduleChoice({
  label,
  checked,
  disabled,
  onPress,
  rowNumber,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onPress: () => void;
  rowNumber: number;
}) {
  return (
    <ScalePressable
      accessibilityRole="checkbox"
      accessibilityLabel={`Demo payment ${rowNumber}: ${label}`}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      className="min-h-11 min-w-11 flex-row items-center gap-1.5 web:cursor-pointer"
    >
      {({ pressed }) => (
        <>
          <View
            className={`h-3.5 w-3.5 items-center justify-center rounded-sm border ${checked ? "border-primaryGreen bg-primaryGreen" : pressed ? "border-primaryGreen bg-white" : "border-primaryGray bg-white"}`}
          >
            {checked && (
              <IncomeIcon name="checkmark" size={11} className="text-white" />
            )}
          </View>
          <Text
            className={`font-PlusJakartaSans-medium-500 text-[10px] ${checked || pressed ? "text-primaryGreen" : "text-primaryGray"}`}
          >
            {label}
          </Text>
        </>
      )}
    </ScalePressable>
  );
}

export default function LoanScheduleSheet({
  entry,
  onClose,
}: {
  entry: LoanEntry;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { schedulePreviews, updateSchedulePreview } = useLoanPreview();
  const { showError } = useAlertDialog();
  const [original, setOriginal] = useState(
    () => schedulePreviews[entry.id] ?? createLoanSchedulePreview(),
  );
  const [rows, setRows] = useState(original);
  const [message, setMessage] = useState("");
  const [contentHeight, setContentHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const offset = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
  });

  const channels = getLoanChannels(entry.alert).filter(
    (channel) => channel === "SMS" || channel === "Call",
  );

  const changed = hasLoanScheduleChanges(original, rows);

  const toggle = (id: string, field: "isPaid" | "isAvailableAtExpense") => {
    setMessage("");
    setRows((current) =>
      current.map((row) =>
        row.installmentId === id ? { ...row, [field]: !row[field] } : row,
      ),
    );
  };

  const save = () => {
    if (!changed) return;

    try {
      const { rows: committed, expensesAdded } = updateSchedulePreview(
        entry.id,
        rows,
      );

      setOriginal(committed);
      setRows(committed);
      setMessage(
        expensesAdded
          ? `${expensesAdded} demo Expense ${expensesAdded === 1 ? "entry" : "entries"} added. Saved for this session only.`
          : "Demo payment status saved for this session only.",
      );
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to save. Please retry. Your selections have been kept.",
        "Unable to update demo schedule",
      );
    }
  };

  return (
    <Modal
      transparent
      visible
      animationType={reduceMotion ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <View
        className="flex-1 justify-end"
        style={{ paddingTop: insets.top + 12 }}
      >
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          className="absolute inset-0 bg-black/50"
        />

        <View
          accessibilityViewIsModal
          className="flex-1 overflow-hidden rounded-t-xl bg-white"
          style={{ paddingLeft: insets.left, paddingRight: insets.right }}
        >
          <View className="flex-row items-center justify-between pl-5 pr-2 pt-2">
            <Text
              accessibilityRole="header"
              className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
            >
              Schedule Loans
            </Text>
            <IncomeIconButton
              icon="close"
              appearance="plain"
              label="Close loan schedule, discard unsaved changes"
              onPress={onClose}
            />
          </View>

          <View className="px-5 pb-3">
            <Text
              numberOfLines={2}
              className="mb-1 font-PlusJakartaSans-medium-500 text-sm text-primaryBlack"
            >
              {entry.loanName}
            </Text>
            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
              Demo schedule: sample dates and amounts. Add to Expense records a
              session-only Expense using today&apos;s date and Bank. Mark as
              Paid changes only the demo status, not loan balances.
            </Text>
          </View>

          <View
            className="min-h-0 flex-1"
            onLayout={(event) =>
              setViewportHeight(event.nativeEvent.layout.height)
            }
          >
            <Animated.ScrollView
              contentContainerClassName="gap-2 px-5 pb-2"
              showsVerticalScrollIndicator={false}
              onContentSizeChange={(_, height) => setContentHeight(height)}
              onScroll={onScroll}
              scrollEventThrottle={16}
            >
              {rows.map((row, index) => {
                const saved = original.find(
                  (item) => item.installmentId === row.installmentId,
                )!;
                const date = parseDateOnly(row.dueDate)?.toLocaleDateString(
                  "en-GB",
                  { day: "2-digit", month: "short", year: "numeric" },
                );

                return (
                  <View
                    key={row.installmentId}
                    className="rounded-lg border border-inputFieldBorder bg-white px-2 py-3"
                  >
                    <Text className="mb-1 font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
                      Next Installment Date: {date}
                    </Text>

                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
                        Installment Amount
                      </Text>
                      <Text className="font-PlusJakartaSans-medium-500 text-base text-primaryBlack">
                        {formatIncomeAmount(row.amount)}
                      </Text>
                    </View>

                    <View className="flex-row flex-wrap items-center justify-between gap-x-2">
                      <View className="flex-row flex-wrap gap-x-3">
                        <ScheduleChoice
                          rowNumber={index + 1}
                          label="Add to Expense"
                          checked={row.isAvailableAtExpense}
                          disabled={saved.isAvailableAtExpense}
                          onPress={() =>
                            toggle(row.installmentId, "isAvailableAtExpense")
                          }
                        />
                        <ScheduleChoice
                          rowNumber={index + 1}
                          label="Mark as Paid"
                          checked={row.isPaid}
                          disabled={saved.isPaid}
                          onPress={() => toggle(row.installmentId, "isPaid")}
                        />
                      </View>

                      <View className="flex-row gap-1">
                        {channels.map((channel) => (
                          <View
                            key={channel}
                            className={`rounded px-2 py-0.5 ${channel === "SMS" ? "bg-alertSmsBackground" : "bg-alertCallBackground"}`}
                          >
                            <Text
                              className={`font-PlusJakartaSans-Regular text-[8px] ${channel === "SMS" ? "text-alertSmsText" : "text-alertCallText"}`}
                            >
                              {channel}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  </View>
                );
              })}
            </Animated.ScrollView>

            <ScrollIndicator
              contentHeight={contentHeight}
              viewportHeight={viewportHeight}
              scrollOffset={0}
              animatedScrollOffset={offset}
              proportional
              trackStyle={{ right: 5 }}
            />
          </View>

          <View
            className="gap-2 px-5 pt-2"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            {!!message && (
              <Text
                accessibilityLiveRegion="polite"
                className="font-PlusJakartaSans-Regular text-xs text-primaryGray"
              >
                {message}
              </Text>
            )}

            <CommonButton
              buttonText="Update"
              disabledCondition1={!changed}
              onPressFunc={save}
            />
            <CommonButton
              buttonText="Back"
              variant="secondary"
              onPressFunc={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
