// Read-only thumbnails shared by Review and Details; originals stay untouched.
import type { ProductDocumentKind, ProductSubmission } from "@/types/Product";
import { Image } from "expo-image";
import { useState } from "react";
import { Text, View } from "react-native";
import ProductPdfDocument, { isPdfDocument } from "./ProductPdfDocument";

export const PRODUCT_DOCUMENT_LABELS: {
  kind: ProductDocumentKind;
  label: string;
}[] = [
  { kind: "invoice", label: "Invoice" },
  { kind: "product", label: "Product photo" },
];

export default function ProductDocumentPreviews({
  documents,
  onSettled,
}: {
  documents: ProductSubmission["documents"];
  onSettled?: (kind: ProductDocumentKind, uri: string) => void;
}) {
  // Store the failing URI, not just a flag: replacing a file permits a new preview.
  const [errors, setErrors] = useState<
    Partial<Record<ProductDocumentKind, string>>
  >({});
  const selected = PRODUCT_DOCUMENT_LABELS.filter(
    ({ kind }) => documents[kind],
  );

  return (
    <View className="gap-1.5">
      <Text
        accessibilityRole="header"
        className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
      >
        Documents
      </Text>
      {selected.length ? (
        <View className="flex-row gap-1.5">
          {selected.map(({ kind, label }) => {
            const document = documents[kind]!;
            return (
              <View
                key={`${kind}:${document.uri}`}
                className="flex-1 items-center justify-center overflow-hidden rounded-xl bg-inputField"
                style={{ aspectRatio: 157 / 104 }}
              >
                {isPdfDocument(document) ? (
                  <ProductPdfDocument
                    document={document}
                    onSettled={() => onSettled?.(kind, document.uri)}
                  />
                ) : errors[kind] === document.uri ? (
                  <Text className="px-2 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray">
                    {label} preview unavailable.
                  </Text>
                ) : (
                  <Image
                    source={{ uri: document.uri }}
                    accessibilityLabel={label}
                    accessible
                    contentFit="cover"
                    style={{ width: "100%", height: "100%" }}
                    onDisplay={() => onSettled?.(kind, document.uri)}
                    onError={() => {
                      setErrors((current) => ({
                        ...current,
                        [kind]: document.uri,
                      }));
                      onSettled?.(kind, document.uri);
                    }}
                  />
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
          No documents selected.
        </Text>
      )}
    </View>
  );
}
