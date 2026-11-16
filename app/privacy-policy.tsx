import LegalDocumentScreen from "@/components/Legal/LegalDocumentScreen";
import { PRIVACY_POLICY } from "@/utils/legalContent";
export default function PrivacyPolicyRoute() {
  return <LegalDocumentScreen title="Privacy Policy" blocks={PRIVACY_POLICY} />;
}
