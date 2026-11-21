import ReadLoadingRegion from "@/components/ui/ReadLoadingRegion";
import useScreenRefresh from "@/hooks/useScreenRefresh";
// Read-only warranty details; exports originals or a PNG of the summary/previews.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ProductDocumentPreviews, {
  PRODUCT_DOCUMENT_LABELS,
} from "@/components/Product/ProductDocumentPreviews";
import ProductSummary from "@/components/Product/ProductSummary";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { ProductDocumentKind, ProductEntry } from "@/types/Product";
import { exportFile } from "@/utils/exportFile";
import {
  getProductDocumentExportInfo,
  productEntryToDraft,
} from "@/utils/product";
import { useIsFocused } from "@react-navigation/native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { captureRef, releaseCapture } from "react-native-view-shot";

export default function ProductDetailsScreen({
  entry,
  onBack,
  onHome,
  onAddExpense,
}: {
  entry: ProductEntry;
  onBack: () => void;
  onHome: () => void;
  onAddExpense: () => void;
}) {
  const { showAlert, showInfo } = useAlertDialog();
  const focused = useIsFocused();
  const captureTarget = useRef<View>(null);
  const exportLock = useRef(false);
  const active = useRef(false);
  const mounted = useRef(true);
  const [busy, setBusy] = useState<ProductDocumentKind | "summary" | null>(
    null,
  );
  const refresh = useScreenRefresh([["products", "detail", entry.id], ["productAlarms"]], !busy, true);
  const [laidOut, setLaidOut] = useState(false);
  const [settled, setSettled] = useState<
    Partial<Record<ProductDocumentKind, string>>
  >({});
  const { width, fontScale } = useWindowDimensions();
  const layoutKey = useMemo(
    () => JSON.stringify([width, fontScale, entry]),
    [width, fontScale, entry],
  );
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const scrollOffset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollOffset.value = event.contentOffset.y;
    },
  });
  const [normalContent, setNormalContent] = useState<{
    key: string;
    height: number;
  } | null>(null);
  const [measuredLayout, setMeasuredLayout] = useState("");
  // Never replace this baseline with the smaller compact height: that would toggle forever.
  const hasMeasurement = normalContent?.key === layoutKey && viewportHeight > 0;
  const compact = hasMeasurement && normalContent.height > viewportHeight + 1;
  const expectedLayout = `${layoutKey}:${compact}`;
  const layoutReady = hasMeasurement && measuredLayout === expectedLayout;
  const bodyStyle = useAnimatedStyle(
    () => ({
      opacity: withTiming(layoutReady ? 1 : 0, {
        duration: 120,
        reduceMotion: ReduceMotion.System,
      }),
    }),
    [layoutReady],
  );

  useEffect(() => {
    scrollOffset.value = 0;
  }, [layoutKey, scrollOffset]);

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

  const onImageSettled = useCallback(
    (kind: ProductDocumentKind, uri: string) => {
      setSettled((current) =>
        current[kind] === uri ? current : { ...current, [kind]: uri },
      );
    },
    [],
  );
  const documents = PRODUCT_DOCUMENT_LABELS.filter(
    ({ kind }) => entry.documents[kind],
  );
  const ready =
    layoutReady &&
    laidOut &&
    documents.every(({ kind }) => settled[kind] === entry.documents[kind]!.uri);

  const download = async (kind: ProductDocumentKind | "summary") => {
    if (exportLock.current || (kind === "summary" && (!ready || refresh.fetching))) return;
    exportLock.current = true;
    setBusy(kind);
    let capturedUri: string | undefined;
    try {
      let uri: string;
      let name: string;
      let mimeType: string;
      if (kind === "summary") {
        // Let any preview-error fallback commit before taking its native snapshot.
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        if (!active.current || !captureTarget.current) return;
        capturedUri = await captureRef(captureTarget, {
          format: "png",
          result: "tmpfile",
        });
        uri = capturedUri;
        const safeName =
          entry.name.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") ||
          "Product";
        name = `${safeName}_Warranty_Summary_${Date.now()}.png`;
        mimeType = "image/png";
      } else {
        const document = entry.documents[kind];
        if (!document) return;
        uri = document.uri;
        ({ name, mimeType } = getProductDocumentExportInfo(document));
      }
      if (!active.current) return;
      const result = await exportFile(uri, name, mimeType);
      if (active.current && result === "saved") {
        showInfo(
          kind === "summary"
            ? "The warranty summary PNG was saved to your chosen folder."
            : "The original document was saved to your chosen folder.",
          kind === "summary" ? "Summary saved" : "Document saved",
        );
      }
    } catch (error) {
      if (active.current)
        showAlert({
          type: "error",
          title: "Unable to export",
          message:
            error instanceof Error
              ? error.message
              : "Please try again. Your Product has not been changed.",
        });
    } finally {
      // Release only view-shot's temporary capture, never a selected source image.
      if (capturedUri) {
        try {
          releaseCapture(capturedUri);
        } catch {
          /* Native cache may already be cleared. */
        }
      }
      exportLock.current = false;
      if (mounted.current) setBusy(null);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <IncomePageHeader notifications title="Warranty Details" onBack={onBack} />
      <View className="relative flex-1">
        {refresh.feedback}
        <Animated.ScrollView
          refreshControl={refresh.control}
          alwaysBounceVertical
          key={layoutKey}
          className="flex-1"
          style={bodyStyle}
          pointerEvents={layoutReady ? "auto" : "none"}
          onLayout={({ nativeEvent }) =>
            setViewportHeight(nativeEvent.layout.height)
          }
          onContentSizeChange={(_, height) => {
            if (height <= 0) return;
            setContentHeight(height);
            if (!compact)
              setNormalContent((current) =>
                current?.key === layoutKey &&
                Math.abs(current.height - height) < 1
                  ? current
                  : { key: layoutKey, height },
              );
            setMeasuredLayout(expectedLayout);
          }}
          contentContainerClassName="pb-3"
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          removeClippedSubviews={false}
        >
          <ReadLoadingRegion loading={refresh.fetching}>
            {/* Capture this laid-out content only: no header, actions or bottom navigation. */}
            <View
              ref={captureTarget}
              collapsable={false}
              onLayout={() => setLaidOut(true)}
              className={`bg-white px-5 pb-1.5 ${compact ? "gap-2 pt-3" : "gap-3 pt-6"}`}
            >
              <ProductSummary
                title="Warranty Summary"
                draft={productEntryToDraft(entry)}
                alertKind={entry.alert.kind}
                alert={entry.alert}
                compact={compact}
              />
              <ProductDocumentPreviews
                documents={entry.documents}
                onSettled={onImageSettled}
              />
            </View>
            {documents.length > 0 && (
              <View className="flex-row gap-1.5 px-5">
                {documents.map(({ kind, label }) => (
                  <ScalePressable
                    key={kind}
                    wrapperStyle={{ flex: 1, minWidth: 0 }}
                    disabled={busy !== null}
                    accessibilityRole="button"
                    accessibilityLabel={`Download original ${label.toLowerCase()}`}
                    accessibilityState={{
                      busy: busy === kind,
                      disabled: busy !== null,
                    }}
                    onPress={() => {
                      void download(kind);
                    }}
                    className="min-h-11 flex-row items-center justify-center gap-1 web:cursor-pointer"
                  >
                    {({ pressed }) => (
                      <>
                        <IncomeIcon
                          name="download-outline"
                          size={17}
                          className={
                            pressed ? "text-primaryGreen" : "text-primaryBlack"
                          }
                        />
                        <Text
                          className={`font-PlusJakartaSans-medium-500 text-[10px] underline ${pressed ? "text-primaryGreen" : "text-primaryBlack"}`}
                        >
                          {busy === kind ? "Exporting..." : "Download"}
                        </Text>
                      </>
                    )}
                  </ScalePressable>
                ))}
              </View>
            )}
          </ReadLoadingRegion>
        </Animated.ScrollView>
        {layoutReady && (
          <ScrollIndicator
            contentHeight={contentHeight}
            viewportHeight={viewportHeight}
            scrollOffset={0}
            animatedScrollOffset={scrollOffset}
            proportional
            trackStyle={{ right: 5 }}
          />
        )}
      </View>
      <View className="gap-3 bg-white px-5 pb-3 pt-3">
        <CommonButton
          buttonText={
            !ready
              ? "Loading previews..."
              : busy === "summary"
                ? "Exporting..."
                : "Download"
          }
          condition={busy === "summary"}
          showLoadingIndicator
          disabledCondition1={!ready || busy !== null || refresh.fetching}
          onPressFunc={() => {
            void download("summary");
          }}
        />
        <CommonButton
          buttonText="Done"
          variant="secondary"
          onPressFunc={onBack}
        />
      </View>
      <View className="bg-white pt-9">
        <HomeBottomNavigation onHome={onHome} onAddExpense={onAddExpense} />
      </View>
    </View>
  );
}
