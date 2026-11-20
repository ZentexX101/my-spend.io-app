// Owns Product steps, local image selections and unscheduled warranty reminders.
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { useEffect, useRef, useState } from "react";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import type { AlertDeliveryKind } from "@/types/Alert";
import type {
  ProductDocumentKind,
  ProductDraftChange,
  ProductLocalDocument,
  ProductSheetStep,
  ProductSubmission,
} from "@/types/Product";
import { DEFAULT_WARRANTY_ALERT_MESSAGE } from "@/utils/constants/alert";

const PREVIOUS_STEP: Record<ProductSheetStep, ProductSheetStep> = {
  details: "details",
  documents: "details",
  "alert-selection": "documents",
  "alert-config": "alert-selection",
};

export function useProductFlow(
  onChange: ProductDraftChange,
  initial?: Pick<ProductSubmission, "documents" | "alert">,
) {
  const { showInfo } = useAlertDialog();
  const [step, setStep] = useState<ProductSheetStep>("details");
  const [alertKind, setAlertKind] = useState<AlertDeliveryKind | null>(
    initial?.alert.kind ?? null,
  );
  const [documents, setDocuments] = useState<
    Record<ProductDocumentKind, ProductLocalDocument | null>
  >(() => ({
    invoice: initial?.documents.invoice
      ? { ...initial.documents.invoice }
      : null,
    product: initial?.documents.product
      ? { ...initial.documents.product }
      : null,
  }));

  const [picking, setPicking] = useState<ProductDocumentKind | null>(null);
  const pickingRef = useRef(false);
  const mountedRef = useRef(true);
  const alerts = useCustomAlertDraft(
    DEFAULT_WARRANTY_ALERT_MESSAGE,
    initial?.alert.custom,
  );
  const emailAlerts = useCustomAlertDraft(
    DEFAULT_WARRANTY_ALERT_MESSAGE,
    undefined,
    false,
    "email",
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const pickDocument = async (kind: ProductDocumentKind) => {
    if (pickingRef.current) return;

    pickingRef.current = true;
    setPicking(kind);

    try {
      if (kind === "invoice") {
        const result = await DocumentPicker.getDocumentAsync({
          type: ["image/*", "application/pdf"],
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (!mountedRef.current || result.canceled) return;
        const asset = result.assets[0];
        if (!asset?.uri) throw Error("No invoice was returned.");
        setDocuments((current) => ({
          ...current,
          invoice: {
            uri: asset.uri,
            name: asset.name,
            mimeType: asset.mimeType,
            fileSize: asset.size,
            width: 0,
            height: 0,
          },
        }));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        allowsMultipleSelection: false,
        quality: 0.9,
        base64: false,
        exif: false,
      });

      if (!mountedRef.current || result.canceled) return;

      const asset = result.assets[0];
      if (!asset?.uri) throw new Error("No image was returned.");

      const document: ProductLocalDocument = {
        uri: asset.uri,
        name: asset.fileName || "Product image",
        mimeType: asset.mimeType ?? undefined,
        fileSize: asset.fileSize,
        width: asset.width,
        height: asset.height,
      };

      setDocuments((current) => ({ ...current, [kind]: document }));
    } catch {
      if (mountedRef.current) {
        showInfo(
          "The image could not be selected. Please try again. Your previous selection has been kept.",
          "Unable to select image",
        );
      }
    } finally {
      pickingRef.current = false;
      if (mountedRef.current) setPicking(null);
    }
  };

  const removeDocument = (kind: ProductDocumentKind) => {
    if (pickingRef.current) return;
    setDocuments((current) => ({ ...current, [kind]: null }));
  };

  const goBack = () => {
    if (pickingRef.current) return;
    setStep((current) => PREVIOUS_STEP[current]);
  };

  // Both Product Details and Alert Manager edit the same card reference.
  const customAlerts = {
    ...alerts,
    updateCard: (value: string) => {
      const digits = value.replace(/\D/g, "").slice(0, 4);
      alerts.updateCard(digits);
      onChange("cardLastDigits", digits);
    },
  };

  return {
    step,
    setStep,
    alertKind,
    setAlertKind,
    documents,
    picking,
    pickDocument,
    removeDocument,
    goBack,
    customAlerts,
    emailAlerts,
  };
}
