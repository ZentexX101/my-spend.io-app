// Lightweight file preview: a PDF is exported as its original bytes, never rendered as an image.
import { useEffect } from "react";
import { Text, View } from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { exportFile } from "@/utils/exportFile";
import { getProductDocumentExportInfo } from "@/utils/product";
import type { ProductLocalDocument } from "@/types/Product";
export function isPdfDocument(document: ProductLocalDocument) {
  return (
    document.mimeType === "application/pdf" ||
    /\.pdf(?:[?#]|$)/i.test(document.uri) ||
    /\.pdf$/i.test(document.name)
  );
}
export default function ProductPdfDocument({
  document,
  onSettled,
}: {
  document: ProductLocalDocument;
  onSettled?: () => void;
}) {
  const { showError } = useAlertDialog();
  useEffect(() => {
    onSettled?.();
  }, [document.uri, onSettled]);
  return (
    <View className="h-full w-full items-center justify-center gap-2 bg-inputField p-3">
      <Text
        className="font-PlusJakartaSans-SemiBold text-primaryBlack"
        numberOfLines={2}
      >
        PDF · {document.name}
      </Text>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel="Open or save invoice PDF"
        className="min-h-11 justify-center"
        onPress={() => {
          const info = getProductDocumentExportInfo(document);
          void exportFile(document.uri, info.name, info.mimeType).catch(
            (error) => showError(error.message, "Unable to open PDF"),
          );
        }}
      >
        <Text className="text-primaryGreen underline">Open / save PDF</Text>
      </ScalePressable>
    </View>
  );
}
