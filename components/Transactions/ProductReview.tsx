// Reviews the private Product draft; Submit performs the confirmed server save.
import CommonButton from "@/components/CommonButton";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import IncomePageHeader from "@/components/Income/IncomePageHeader";
import ProductDocumentPreviews from "@/components/Product/ProductDocumentPreviews";
import ProductSummary from "@/components/Product/ProductSummary";
import type { AlertDeliveryKind } from "@/types/Alert";
import type { ProductDraft, ProductSubmission } from "@/types/Product";
import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

interface ProductReviewProps {
  draft: ProductDraft;
  documents: ProductSubmission["documents"];
  alertKind: AlertDeliveryKind | null;
  onBack: () => void;
  onSubmit: () => void;
  onHome: () => void;
  onAddExpense: () => void;
  submitted?: boolean;
  submitting?: boolean;
}

const REVIEW_ENTER = FadeIn.duration(120).reduceMotion(ReduceMotion.System);

export default function ProductReview({
  draft,
  documents,
  alertKind,
  onBack,
  onSubmit,
  onHome,
  submitted = false,
  submitting = false,
  onAddExpense,
}: ProductReviewProps) {
  const { top, left, right } = useSafeAreaInsets();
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
        <ProductSummary draft={draft} alertKind={alertKind} />
        <ProductDocumentPreviews documents={documents} />
      </ScrollView>
      <View className="bg-white px-5 pb-3 pt-3">
        <CommonButton
          buttonText={
            submitting ? "Saving..." : submitted ? "View Products" : "Submit"
          }
          disabledCondition1={submitting}
          onPressFunc={onSubmit}
        />
      </View>
      {/* Bottom navigation owns the bottom safe inset and floating-button clearance. */}
      <View className="bg-white pt-9">
        <HomeBottomNavigation onHome={onHome} onAddExpense={onAddExpense} />
      </View>
    </Animated.View>
  );
}
