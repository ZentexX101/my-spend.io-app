// Coordinates the Product Details checkpoint; Documents is not implemented yet.
import CommonButton from "@/components/CommonButton";
import ProductDetailsForm from "@/components/Transactions/ProductDetailsForm";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type {
  ProductDraft,
  ProductDraftChange,
  ProductFormErrors,
} from "@/types/Product";
import { validateProductDraft } from "@/utils/validators/productValidator";
import { useState } from "react";
import { Keyboard, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProductDetailsStep({
  draft,
  onChange,
}: {
  draft: ProductDraft;
  onChange: ProductDraftChange;
}) {
  const { bottom } = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [validationAttempt, setValidationAttempt] = useState(0);

  const updateField: ProductDraftChange = (field, value) => {
    onChange(field, value);
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleNext = () => {
    const nextErrors = validateProductDraft(draft);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length) {
      setValidationAttempt((attempt) => attempt + 1);
      return;
    }

    Keyboard.dismiss();
    showInfo(
      "Product details are valid. Document upload is the next checkpoint. Nothing has been saved or added to expenses.",
      "Documents comes next",
    );
  };

  return (
    <View className="flex-1">
      <ProductDetailsForm
        draft={draft}
        errors={errors}
        validationAttempt={validationAttempt}
        onChange={updateField}
      />

      <View
        className="bg-white px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 24) }}
      >
        <CommonButton buttonText="Next" onPressFunc={handleNext} />
      </View>
    </View>
  );
}
