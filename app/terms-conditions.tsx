import LegalDocumentScreen from "@/components/Legal/LegalDocumentScreen";
import { TERMS_AND_CONDITIONS } from "@/utils/legalContent";
export default function TermsConditionsRoute() {
  return (
    <LegalDocumentScreen
      title="Terms and Conditions"
      blocks={TERMS_AND_CONDITIONS}
    />
  );
}
