import DataRegion from "@/components/ui/DataRegion";
import { useSavedLoan } from "@/hooks/useLoanData";
import { LoanScheduleError } from "@/api/apis/loanService";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useAuth } from "@/providers/AuthContexProvider";
// Private checkbox draft over the real server schedule; only Update commits one-way actions.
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
import { useAccountMoney } from "@/hooks/useAccountMoney";
import { getLoanChannels } from "@/utils/loan";
import { hasLoanScheduleChanges } from "@/utils/loanSchedulePreview";
import { useEffect, useRef, useState } from "react";
import type { LoanSchedulePreviewRow } from "@/utils/loanSchedulePreview";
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
      accessibilityLabel={`Payment ${rowNumber}: ${label}`}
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
  const formatIncomeAmount = useAccountMoney();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { updateSchedule } = useLoanPreview();
  const detail = useSavedLoan(entry.id);
  const { user } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const active = () => mounted.current && owner.current === account;
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const initialized = useRef(false);
  const { showError } = useAlertDialog();
  const [original, setOriginal] = useState<LoanSchedulePreviewRow[]>([]);
  const [rows, setRows] = useState<LoanSchedulePreviewRow[]>([]);
  useEffect(() => {
    if (!initialized.current && detail.entry && !detail.loading) {
      const data = detail.entry.paymentSchedule || [];
      setOriginal(data);
      setRows(data);
      initialized.current = true;
    }
  }, [detail.entry, detail.loading]);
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
  const close = () => {
    if (!lock.current) onClose();
  };
  const refresh = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await detail.refetch();
      if (!active()) return;
      if (!result) throw Error("Unable to refresh schedule.");
      const data = result.paymentSchedule || [];
      setOriginal(data);
      setRows(data);
      initialized.current = true;
      setNeedsRefresh(false);
    } catch (error) {
      if (active())
        showError(getErrorMessage(error, "Unable to refresh schedule."));
    } finally {
      lock.current = false;
      if (active()) setBusy(false);
    }
  };

  const toggle = (id: string, field: "isPaid" | "isAvailableAtExpense") => {
    if (lock.current) return;
    setMessage("");
    setRows((current) =>
      current.map((row) =>
        row.installmentId === id ? { ...row, [field]: !row[field] } : row,
      ),
    );
  };

  const save = async () => {
    if (lock.current || !changed || needsRefresh) return;
    lock.current = true;
    setBusy(true);
    try {
      const committed = await updateSchedule(entry.id, original, rows);
      if (!active()) return;
      setOriginal(committed.paymentSchedule || []);
      setRows(committed.paymentSchedule || []);
      setMessage("Your selected payment actions have been saved.");
    } catch (error) {
      if (!active()) return;
      const current = error instanceof LoanScheduleError ? error.current : null;
      if (current) {
        const data = (current.paymentSchedule || []).map((row) => ({
          ...row,
          dueDate: row.dueDate.slice(0, 10),
        }));
        setOriginal(data);
        setRows(data);
      } else setNeedsRefresh(true);
      const text = getErrorMessage(
        error,
        "Unable to confirm Update. Refresh the schedule before trying again.",
      );
      setMessage(text);
      showError(text, "Schedule update not fully confirmed");
    } finally {
      lock.current = false;
      if (active()) setBusy(false);
    }
  };

  return (
    <Modal
      transparent
      visible
      animationType={reduceMotion ? "none" : "slide"}
      onRequestClose={close}
    >
      <View
        className="flex-1 justify-end"
        style={{ paddingTop: insets.top + 12 }}
      >
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={close}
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
              onPress={close}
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
              Select Paid and Add to Expense separately, then tap Update.
              Confirmed actions cannot be reversed here.
            </Text>
          </View>

          <View
            className="min-h-0 flex-1"
            onLayout={(event) =>
              setViewportHeight(event.nativeEvent.layout.height)
            }
          >
            <DataRegion
              loading={!initialized.current && !detail.error}
              error={!initialized.current ? detail.error : undefined}
              retry={() => {
                void refresh();
              }}
            >
              {initialized.current && rows.length === 0 && (
                <Text className="px-5 text-sm text-primaryGray">
                  No installment schedule is available for this Loan.
                </Text>
              )}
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
                            disabled={
                              busy || needsRefresh || saved.isAvailableAtExpense
                            }
                            onPress={() =>
                              toggle(row.installmentId, "isAvailableAtExpense")
                            }
                          />
                          <ScheduleChoice
                            rowNumber={index + 1}
                            label="Mark as Paid"
                            checked={row.isPaid}
                            disabled={busy || needsRefresh || saved.isPaid}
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
            </DataRegion>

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
              buttonText={
                busy
                  ? "Updating..."
                  : needsRefresh
                    ? "Refresh Schedule"
                    : "Update"
              }
              disabledCondition1={busy || (!needsRefresh && !changed)}
              onPressFunc={needsRefresh ? refresh : save}
            />
            <CommonButton
              buttonText="Back"
              disabledCondition1={busy}
              variant="secondary"
              onPressFunc={close}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
