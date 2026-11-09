// Reviews the preserved Product draft and selected local documents before saving.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import type { AlertDeliveryKind } from "@/types/Alert";
import type {
  ProductDocumentKind,
  ProductDraft,
  ProductLocalDocument,
} from "@/types/Product";
import { parseDateOnly } from "@/utils/date";
import { formatIncomeAmount } from "@/utils/income";
import { isProductCardMethod } from "@/utils/validators/productValidator";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

interface ProductReviewProps {
  draft: ProductDraft;
  documents: Record<ProductDocumentKind, ProductLocalDocument | null>;
  alertKind: AlertDeliveryKind | null;
  onBack: () => void;
  onSubmit: () => void;
  onHome: () => void;
  onAddExpense: () => void;
  submitted?: boolean;
}

const REVIEW_ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

const DOCUMENTS: { kind: ProductDocumentKind; label: string }[] = [
  { kind: "invoice", label: "Invoice" },
  { kind: "product", label: "Product photo" },
];

function formatReviewDate(value: string): string {
  return (
    parseDateOnly(value)?.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? "—"
  );
}

export default function ProductReview({
  draft,
  documents,
  alertKind,
  onBack,
  onSubmit,
  onHome,
  submitted = false,
  onAddExpense,
}: ProductReviewProps) {
  const { top, left, right } = useSafeAreaInsets();
  const [imageErrors, setImageErrors] = useState<
    Partial<Record<ProductDocumentKind, boolean>>
  >({});

  const rows = [
    { label: "Product Name:", value: draft.name },
    {
      label: "Purchase Price:",
      value: formatIncomeAmount(Number(draft.price)),
    },
    { label: "Categories:", value: draft.category },
    { label: "Shop details:", value: draft.shopDetails || "—" },
    { label: "Payment Method:", value: draft.paymentMethod || "—" },
    ...(isProductCardMethod(draft.paymentMethod)
      ? [
          {
            label: "Card reference:",
            value: draft.cardLastDigits || "—",
          },
        ]
      : []),
    {
      label: "Warranty Start Date:",
      value: formatReviewDate(draft.warrantyStartDate),
    },
    {
      label: "Warranty End Date:",
      value: formatReviewDate(draft.warrantyEndDate),
    },
    {
      label: "Alert Manager:",
      value:
        alertKind === "custom"
          ? "Custom Alert"
          : alertKind === "email"
            ? "Default Alert"
            : "No alert selected",
    },
  ];

  const selectedDocuments = DOCUMENTS.filter(
    ({ kind }) => documents[kind] !== null,
  );

  return (
    <Animated.View
      entering={REVIEW_ENTER}
      className="flex-1 bg-white"
      style={{ paddingTop: top, paddingLeft: left, paddingRight: right }}
    >
      <StatusBar style="dark" />
      <IncomePageHeader title="Add Warranty" onBack={onBack} />

      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 px-5 py-6"
        showsVerticalScrollIndicator={false}
      >
        <View className="rounded-2xl bg-inputField px-3 py-4">
          <Text
            accessibilityRole="header"
            className="mb-3 font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
          >
            Warranty Review
          </Text>

          {rows.map((row, index) => (
            <View
              key={row.label}
              className={`min-h-[34px] flex-row items-start gap-3 py-2 ${
                index < rows.length - 1 ? "mb-2" : ""
              }`}
            >
              <Text className="flex-1 font-PlusJakartaSans-Regular text-sm text-primaryGray">
                {row.label}
              </Text>
              <Text className="flex-1 text-right font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                {row.value}
              </Text>
            </View>
          ))}
        </View>

        <View className="gap-1.5">
          <Text
            accessibilityRole="header"
            className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
          >
            Documents
          </Text>

          {selectedDocuments.length ? (
            <View className="flex-row gap-1.5">
              {selectedDocuments.map(({ kind, label }) => (
                <View
                  key={kind}
                  className="flex-1 items-center justify-center overflow-hidden rounded-xl bg-inputField"
                  style={{ aspectRatio: 157 / 104 }}
                >
                  {imageErrors[kind] ? (
                    <Text className="px-2 text-center font-PlusJakartaSans-Regular text-xs text-primaryGray">
                      {label} preview unavailable. Go Back to select it again.
                    </Text>
                  ) : (
                    <Image
                      source={{ uri: documents[kind]!.uri }}
                      accessibilityLabel={label}
                      accessible
                      contentFit="cover"
                      style={{ width: "100%", height: "100%" }}
                      onError={() =>
                        setImageErrors((current) => ({
                          ...current,
                          [kind]: true,
                        }))
                      }
                    />
                  )}
                </View>
              ))}
            </View>
          ) : (
            <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
              No documents selected.
            </Text>
          )}
        </View>
      </ScrollView>

      <View className="bg-white px-5 pb-3 pt-3">
        <CommonButton
          buttonText={submitted ? "View Products" : "Submit"}
          onPressFunc={onSubmit}
        />
      </View>

      {/* The existing navigation owns bottom insets and floating-button clearance. */}
      <View className="bg-white pt-9">
        <HomeBottomNavigation onHome={onHome} onAddExpense={onAddExpense} />
      </View>
    </Animated.View>
  );
}
