// Export stays outside report entry work; range selection uses the existing native calendar and save/share helper.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import { useAuth } from "@/providers/AuthContexProvider";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { exportReport } from "@/utils/reportPdf";
import { useEffect, useRef, useState } from "react";
import {
  Modal,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
export default function ReportExport({ active }: { active: boolean }) {
  const { user } = useAuth(),
    { showError, showInfo } = useAlertDialog(),
    { width, height } = useWindowDimensions(),
    insets = useSafeAreaInsets(),
    reduced = useReducedMotion();
  const [open, setOpen] = useState(false),
    [calendar, setCalendar] = useState(false),
    [dates, setDates] = useState({ startDate: "", endDate: "" }),
    [busy, setBusy] = useState(false);
  const lock = useRef(false),
    owner = useRef(user?.userId),
    controller = useRef<AbortController | null>(null),
    mounted = useRef(true);
  owner.current = user?.userId;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    controller.current?.abort();
    setOpen(false);
    setCalendar(false);
    setDates({ startDate: "", endDate: "" });
  }, [user?.userId]);
  useEffect(() => {
    if (!active) {
      controller.current?.abort();
      setOpen(false);
      setCalendar(false);
    }
  }, [active]);
  const submit = async () => {
    if (lock.current || !user?.userId) return;
    lock.current = true;
    setBusy(true);
    const account = user.userId;
    const abort = new AbortController();
    controller.current = abort;
    let stage = "starting";
    const reportStage = (next: string) => {
      stage = next;
      if (__DEV__) console.log("[ReportPdfDebug] stage", { stage });
    };
    try {
      const result = await exportReport(
        dates.startDate,
        dates.endDate,
        user.currency || "USD",
        abort.signal,
        () => mounted.current && owner.current === account,
        reportStage,
      );
      if (
        !abort.signal.aborted &&
        mounted.current &&
        owner.current === account
      ) {
        setOpen(false);
        if (result === "saved")
          showInfo(
            "Your PDF was saved to the selected folder.",
            "Report saved",
          );
      }
    } catch {
      if (__DEV__)
        console.log("[ReportPdfDebug] failed", {
          stage,
          cancelled: abort.signal.aborted || owner.current !== account,
        });
      if (!abort.signal.aborted && mounted.current && owner.current === account)
        showError(
          stage === "report_request"
            ? "Couldn't load report data. Please check your connection and try again."
            : stage === "file_save"
              ? "Couldn't save or share the PDF. Please try again."
              : "Couldn't create the PDF. Please try again.",
          "Could not export report",
        );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <>
      <ScalePressable
        disabled={!active}
        accessibilityRole="button"
        accessibilityLabel="Download Income and Expense report PDF"
        accessibilityState={{ disabled: !active, expanded: open }}
        onPress={() => setOpen(true)}
        className="h-11 w-11 items-center justify-center rounded-full"
      >
        {({ pressed }) => (
          <Ionicons
            name="download-outline"
            size={24}
            color={pressed || open ? "#00A46B" : "#545454"}
          />
        )}
      </ScalePressable>
      <Modal
        visible={open && active}
        transparent
        statusBarTranslucent
        animationType={reduced ? "none" : "fade"}
        onRequestClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <View
          style={{
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 16,
            paddingHorizontal: 16,
          }}
          className="flex-1 justify-center bg-black/30"
        >
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Close PDF export"
            disabled={busy}
            onPress={() => setOpen(false)}
            style={{ position: "absolute", inset: 0 }}
          />
          <ScrollView
            className="rounded-2xl bg-white"
            style={{
              maxHeight: Math.max(
                100,
                height - insets.top - insets.bottom - 32,
              ),
            }}
            contentContainerStyle={{ padding: 20, gap: 16 }}
            showsVerticalScrollIndicator={false}
          >
            <Text className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
              Income &amp; Expense Report
            </Text>
            <Text className="text-xs text-primaryGray">
              Blank dates include all available records.
            </Text>
            <ScalePressable
              disabled={busy}
              accessibilityRole="button"
              onPress={() => setCalendar(true)}
              className="min-h-11 justify-center rounded-lg border border-inputFieldBorder p-3"
            >
              <Text className="text-sm text-primaryBlack">
                {dates.startDate || "Start date (optional)"} —{" "}
                {dates.endDate || "End date (optional)"}
              </Text>
            </ScalePressable>
            <View className="flex-row justify-between">
              <ScalePressable
                disabled={busy}
                accessibilityRole="button"
                onPress={() => setDates((d) => ({ ...d, startDate: "" }))}
                className="min-h-11 justify-center"
              >
                <Text className="text-xs text-primaryGreen">Clear start</Text>
              </ScalePressable>
              <ScalePressable
                disabled={busy}
                accessibilityRole="button"
                onPress={() => setDates((d) => ({ ...d, endDate: "" }))}
                className="min-h-11 justify-center"
              >
                <Text className="text-xs text-primaryGreen">Clear end</Text>
              </ScalePressable>
            </View>
            <CommonButton
              variant="secondary"
              buttonText="Clear dates"
              disabledCondition1={busy}
              onPressFunc={() => setDates({ startDate: "", endDate: "" })}
            />
            <CommonButton
              buttonText={busy ? "Preparing PDF…" : "Save / Share PDF"}
              disabledCondition1={busy}
              onPressFunc={() => void submit()}
            />
            <CommonButton
              variant="secondary"
              buttonText="Cancel"
              disabledCondition1={busy}
              onPressFunc={() => setOpen(false)}
            />
          </ScrollView>
          {calendar && !busy && (
            <View style={{ position: "absolute", inset: 0 }}>
              <CalendarDatePicker
                mode="range"
                value={dates}
                anchor={{
                  x: 16,
                  y: insets.top + 50,
                  width: width - 32,
                  height: 44,
                }}
                viewportWidth={width}
                viewportHeight={height}
                bottomClearance={insets.bottom}
                onClose={() => setCalendar(false)}
                onApply={(range) => {
                  setDates(range);
                  setCalendar(false);
                }}
              />
            </View>
          )}
        </View>
      </Modal>
    </>
  );
}
