// Small fixed loading shapes; cached content stays visible during background refresh.
import CommonButton from "@/components/CommonButton";
import LoadingPulse from "./LoadingPulse";
import { View } from "react-native";
export default function DataRegion({
  loading,
  error,
  retry,
  children,
  keepContentWhileLoading = false,
}: {
  loading?: boolean;
  error?: unknown;
  retry: () => void;
  children?: React.ReactNode;
  // Numeric overview children own their dots and ranking placeholders.
  keepContentWhileLoading?: boolean;
}) {
  if (loading && keepContentWhileLoading) return <>{children}</>;
  if (loading)
    return (
      <LoadingPulse
        accessibilityRole="progressbar"
        accessibilityLabel="Loading data"
        className="gap-3 py-3"
      >
        {[0, 1, 2].map((id) => (
          <View key={id} className="h-12 rounded-lg bg-inputField" />
        ))}
      </LoadingPulse>
    );
  if (error)
    return (
      <CommonButton
        variant="secondary"
        buttonText="Unable to load. Retry"
        onPressFunc={retry}
      />
    );
  return <>{children}</>;
}
