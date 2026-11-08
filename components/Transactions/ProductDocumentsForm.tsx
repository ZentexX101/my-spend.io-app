// Displays local document previews using Figma's gradient and remove control.
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import ScalePressable from "@/components/ui/ScalePressable";
import type { useProductFlow } from "@/hooks/useProductFlow";
import type { ProductDocumentKind } from "@/types/Product";
import { Image } from "expo-image";
import { useId } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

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
}: {
  flow: ReturnType<typeof useProductFlow>;
}) {
  const busy = flow.picking !== null;
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-4 px-5 pb-6"
      showsVerticalScrollIndicator={false}
    >
      <Text className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
        Upload Documents
      </Text>

      {DOCUMENT_FIELDS.map(({ kind, label, action }) => {
        const document = flow.documents[kind];
        const gradientId = `documentShade-${instanceId}-${kind}`;

        return (
          <View key={kind} className="gap-1.5">
            <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
              {label}
            </Text>

            <View
              className="relative items-center justify-center overflow-hidden rounded-lg bg-inputField"
              style={styles.previewCard}
            >
              {document ? (
                <>
                  <Image
                    source={{ uri: document.uri }}
                    contentFit="cover"
                    accessibilityLabel={`${label} preview`}
                    style={StyleSheet.absoluteFill}
                  />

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
          </View>
        );
      })}
    </ScrollView>
  );
}
