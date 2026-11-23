import ReadLoadingRegion from "@/components/ui/ReadLoadingRegion";
import DetailPdfButton from "./DetailPdfButton";
import type { DetailRecord } from "@/utils/detailPdf";
import useScreenRefresh from "@/hooks/useScreenRefresh";
import type { QueryKey } from "@tanstack/react-query";
// Reusable fixed-action summary page; optional PNG export captures content only.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { exportFile } from "@/utils/exportFile";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureRef, releaseCapture } from "react-native-view-shot";
const ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

export default function TransactionSummaryPage({
  title,
  children,
  onBack,
  onHome,
  onAddExpense,
  primaryLabel,
  onPrimary,
  exportName,
  secondaryLabel,
  disabled = false,
  refreshScopes = [],
  notifications = false,
  pdf,
}: {
  title: string;
  children: ReactNode;
  onBack: () => void;
  onHome: () => void;
  onAddExpense: () => void;
  primaryLabel: string;
  onPrimary?: () => void;
  exportName?: string;
  secondaryLabel?: string;
  disabled?: boolean;
  refreshScopes?: QueryKey[];
  notifications?: boolean;
  pdf?: DetailRecord;
}) {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { showAlert, showInfo } = useAlertDialog();
  const target = useRef<View>(null);
  const lock = useRef(false);
  const mounted = useRef(true);
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const refresh = useScreenRefresh(refreshScopes, !busy && !disabled);
  const [ready, setReady] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      offset.value = event.contentOffset.y;
    },
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    active.current = focused;
    return () => {
      active.current = false;
    };
  }, [focused]);
  const download = async () => {
    if (
      lock.current ||
      refresh.fetching ||
      !ready ||
      !exportName ||
      !target.current
    )
      return;
    lock.current = true;
    setBusy(true);
    let uri: string | undefined;
    try {
      uri = await captureRef(target, { format: "png", result: "tmpfile" });
      if (!active.current) return;
      const name =
        exportName.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") ||
        "Summary";
      const result = await exportFile(
        uri,
        `${name}_${Date.now()}.png`,
        "image/png",
      );
      if (active.current && result === "saved")
        showInfo(
          "The summary PNG was saved to your chosen folder.",
          "Summary saved",
        );
    } catch (error) {
      if (active.current)
        showAlert({
          type: "error",
          title: "Unable to export summary",
          message:
            error instanceof Error
              ? error.message
              : "Please retry. Your record has not been changed.",
        });
    } finally {
      if (uri) {
        try {
          releaseCapture(uri);
        } catch {
          /* Only release our temporary native capture. */
        }
      }
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <Animated.View
      entering={ENTER}
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {focused && <StatusBar style="dark" />}
      <IncomePageHeader
        notifications={notifications}
        title={title}
        onBack={onBack}
      />
      <View
        className="relative flex-1"
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
      >
        {refresh.feedback}
        <Animated.ScrollView
          refreshControl={refresh.control}
          alwaysBounceVertical
          className="flex-1"
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(_, height) => setContentHeight(height)}
        >
          <View
            ref={target}
            collapsable={false}
            onLayout={() => setReady(true)}
            className="bg-white px-5 py-6"
          >
            <ReadLoadingRegion loading={refresh.fetching}>
              {children}
            </ReadLoadingRegion>
          </View>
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
      <View className="gap-3 bg-white px-5 pb-3 pt-3">
        {pdf ? (
          <DetailPdfButton
            loading={refresh.fetching}
            record={pdf}
            disabled={disabled || refresh.fetching}
            onBusy={setBusy}
          />
        ) : (
          <CommonButton
            buttonText={primaryLabel}
            condition={busy}
            showLoadingIndicator
            disabledCondition1={
              disabled || Boolean(exportName && (!ready || refresh.fetching))
            }
            onPressFunc={
              exportName
                ? () => {
                    void download();
                  }
                : () => onPrimary?.()
            }
          />
        )}
        {secondaryLabel && (
          <CommonButton
            buttonText={secondaryLabel}
            variant="secondary"
            onPressFunc={onBack}
          />
        )}
      </View>
      <View className="bg-white pt-9">
        <HomeBottomNavigation onHome={onHome} onAddExpense={onAddExpense} />
      </View>
    </Animated.View>
  );
}
