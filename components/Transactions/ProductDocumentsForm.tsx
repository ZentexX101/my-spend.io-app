// Displays local document previews using Figma's gradient and remove control.
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import ScalePressable from "@/components/ui/ScalePressable";
import type { useProductFlow } from "@/hooks/useProductFlow";
import type { ProductDocumentKind } from "@/types/Product";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { exportFile } from "@/utils/exportFile";
import { getProductDocumentExportInfo } from "@/utils/product";
import { Image } from "expo-image";
import { useEffect, useId, useRef, useState } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import ProductPdfDocument, {
  isPdfDocument,
} from "@/components/Product/ProductPdfDocument";

const DOCUMENT_FIELDS: {
  kind: ProductDocumentKind;
  label: string;
  action: string;
}[] = [
  { kind: "invoice", label: "Invoice", action: "Upload Invoice" },
  { kind: "product", label: "Product Photo", action: "Upload Product" },
];
const PREVIEW_SHADE_COLOR = "black";

const styles = StyleSheet.create({
  // Figma's 320×163 card scales with the available width.
  previewCard: {
    width: "100%",
    aspectRatio: 320 / 163,
  },
  editOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  editOverlaySurface: {
    ...StyleSheet.absoluteFill,
    backgroundColor: PREVIEW_SHADE_COLOR,
    opacity: 0.4,
  },
  removeControl: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 44,
    height: 44,
    zIndex: 2,
  },
  removeCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  removeCircleSurface: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "white",
    opacity: 0.4,
  },
});

export default function ProductDocumentsForm({
  flow,
  variant = "upload",
  expense = false,
}: {
  flow: ReturnType<typeof useProductFlow>;
  expense?: boolean;
  variant?: "upload" | "edit";
}) {
  const { showAlert, showInfo } = useAlertDialog();
  const [downloading, setDownloading] = useState<ProductDocumentKind | null>(
    null,
  );
  const [imageErrors, setImageErrors] = useState<
    Partial<Record<ProductDocumentKind, string>>
  >({});
  const downloadLock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const busy = flow.picking !== null || downloading !== null;
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const isEditing = variant === "edit";

  const download = async (kind: ProductDocumentKind) => {
    const document = flow.documents[kind];
    if (!document || busy || downloadLock.current) return;
    downloadLock.current = true;
    setDownloading(kind);
    Keyboard.dismiss();
    try {
      const info = getProductDocumentExportInfo(document);
      const result = await exportFile(document.uri, info.name, info.mimeType);
      if (mounted.current && result === "saved")
        showInfo(
          "The original document was saved to your chosen folder.",
          "Document saved",
        );
    } catch (error) {
      if (mounted.current)
        showAlert({
          type: "error",
          title: "Unable to export document",
          message:
            error instanceof Error
              ? error.message
              : "Please try again. Your selected document has been kept.",
        });
    } finally {
      downloadLock.current = false;
      if (mounted.current) setDownloading(null);
    }
  };

  const content = (
    <>
      {!expense && (
        <Text className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          {isEditing ? "Documents" : "Upload Documents"}
        </Text>
      )}
      <View
        className={
          expense ? "gap-4" : isEditing ? "mt-2 flex-row gap-2" : "mt-4 gap-4"
        }
      >
        {DOCUMENT_FIELDS.filter(
          (row) => !expense || row.kind === "product",
        ).map(({ kind, label: originalLabel, action: originalAction }) => {
          const label = expense ? "Receipt image" : originalLabel;
          const action = expense ? "Upload Receipt" : originalAction;
          const document = flow.documents[kind];
          const gradientId = `documentShade-${instanceId}-${kind}`;

          return (
            <View
              key={kind}
              className="gap-1.5"
              style={isEditing ? { flex: 1, minWidth: 0 } : undefined}
            >
              {!isEditing && !expense && (
                <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                  {label}
                </Text>
              )}

              <View
                className="relative items-center justify-center overflow-hidden rounded-lg bg-inputField"
                style={
                  isEditing
                    ? { width: "100%", aspectRatio: 157 / 104 }
                    : styles.previewCard
                }
              >
                {document ? (
                  <>
                    {isPdfDocument(document) ? (
                      <ProductPdfDocument document={document} />
                    ) : (
                      <Image
                        source={{ uri: document.uri }}
                        contentFit="cover"
                        accessibilityLabel={`${label} preview`}
                        style={StyleSheet.absoluteFill}
                        onError={() =>
                          setImageErrors((current) => ({
                            ...current,
                            [kind]: document.uri,
                          }))
                        }
                      />
                    )}
                    {imageErrors[kind] === document.uri && (
                      <View className="absolute inset-0 items-center justify-center bg-inputField px-2">
                        <Text className="text-center font-PlusJakartaSans-medium-500 text-xs text-primaryGray">
                          Preview unavailable
                        </Text>
                      </View>
                    )}

                    {/* Visual shading only; never intercept image/control touches. */}
                    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                      <Svg
                        width="100%"
                        height="100%"
                        color="black"
                        accessible={false}
                      >
                        <Defs>
                          <LinearGradient
                            id={gradientId}
                            x1="49.6%"
                            y1="0%"
                            x2="50.4%"
                            y2="100%"
                          >
                            <Stop
                              offset="7.3116%"
                              stopColor={PREVIEW_SHADE_COLOR}
                              stopOpacity={0.15}
                            />
                            <Stop
                              offset="48.494%"
                              stopColor={PREVIEW_SHADE_COLOR}
                              stopOpacity={0}
                            />
                            <Stop
                              offset="98.6%"
                              stopColor={PREVIEW_SHADE_COLOR}
                              stopOpacity={0.15}
                            />
                          </LinearGradient>
                        </Defs>

                        <Rect
                          width="100%"
                          height="100%"
                          fill={`url(#${gradientId})`}
                        />
                      </Svg>
                    </View>

                    {isEditing && (
                      // Centre the action without dimming its text or the remove control.
                      <View pointerEvents="box-none" style={styles.editOverlay}>
                        <View
                          pointerEvents="none"
                          style={styles.editOverlaySurface}
                        />
                        <ScalePressable
                          wrapperStyle={{
                            zIndex: 1,
                          }}
                          disabled={busy}
                          accessibilityRole="button"
                          accessibilityLabel={`Change ${label.toLowerCase()}`}
                          onPress={() => {
                            Keyboard.dismiss();
                            void flow.pickDocument(kind);
                          }}
                          className="min-h-11 justify-center rounded bg-primaryGreen px-2 web:cursor-pointer"
                        >
                          <Text className="font-PlusJakartaSans-SemiBold text-[10px] text-white">
                            Change Image
                          </Text>
                        </ScalePressable>
                      </View>
                    )}

                    <ScalePressable
                      wrapperStyle={styles.removeControl}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${label.toLowerCase()} selection`}
                      onPress={() => flow.removeDocument(kind)}
                      className="h-full w-full items-end justify-start p-1.5 web:cursor-pointer"
                    >
                      {({ pressed }) => (
                        <View pointerEvents="none" style={styles.removeCircle}>
                          <View style={styles.removeCircleSurface} />

                          <IncomeIcon
                            name="close"
                            size={22}
                            className={
                              pressed ? "text-primaryGreen" : "text-white"
                            }
                          />
                        </View>
                      )}
                    </ScalePressable>
                  </>
                ) : isEditing ? (
                  <ScalePressable
                    wrapperStyle={{ width: "100%", height: "100%" }}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={action}
                    onPress={() => {
                      Keyboard.dismiss();
                      void flow.pickDocument(kind);
                    }}
                    className={`h-full w-full min-h-11 items-center justify-center gap-1 p-2 web:cursor-pointer ${busy ? "opacity-50" : ""}`}
                  >
                    <IncomeIcon
                      name="image-outline"
                      size={24}
                      className="text-primaryGray"
                    />
                    <Text className="text-center font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                      {flow.picking === kind ? "Opening..." : action}
                    </Text>
                  </ScalePressable>
                ) : (
                  <View className="items-center gap-3 p-3">
                    <IncomeIcon
                      name="cloud-upload-outline"
                      size={28}
                      className="text-primaryGray"
                    />

                    <ScalePressable
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel={action}
                      onPress={() => {
                        void flow.pickDocument(kind);
                      }}
                      className={`min-h-11 justify-center rounded bg-dividerLine px-4 web:cursor-pointer ${
                        busy ? "opacity-50" : ""
                      }`}
                    >
                      <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                        {flow.picking === kind ? "Opening..." : action}
                      </Text>
                    </ScalePressable>
                  </View>
                )}
              </View>
              {isEditing && document && (
                <ScalePressable
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={`Download original ${label.toLowerCase()}`}
                  accessibilityState={{
                    busy: downloading === kind,
                    disabled: busy,
                  }}
                  onPress={() => {
                    void download(kind);
                  }}
                  className={`min-h-11 flex-row items-center justify-center gap-1 web:cursor-pointer ${busy ? "opacity-50" : ""}`}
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
                        {downloading === kind ? "Exporting..." : "Download"}
                      </Text>
                    </>
                  )}
                </ScalePressable>
              )}
            </View>
          );
        })}
      </View>
    </>
  );
  // Expense already lives inside its form's padded scroll container.
  return isEditing || expense ? (
    <View className={expense ? undefined : "mt-4"}>{content}</View>
  ) : (
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-5 pb-6"
      showsVerticalScrollIndicator={false}
    >
      {content}
    </ScrollView>
  );
}
