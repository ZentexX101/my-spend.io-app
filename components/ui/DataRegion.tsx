// Small fixed loading shapes; cached content stays visible during background refresh.
import CommonButton from "@/components/CommonButton";
import { View } from "react-native";
export default function DataRegion({ loading, error, retry, children }: { loading?: boolean; error?: unknown; retry:()=>void; children?:React.ReactNode }) {
  if (loading) return <View accessibilityRole="progressbar" accessibilityLabel="Loading data" className="gap-3 py-3">{[0,1,2].map(id=><View key={id} className="h-12 rounded-lg bg-inputField" />)}</View>;
  if (error) return <CommonButton variant="secondary" buttonText="Unable to load. Retry" onPressFunc={retry} />;
  return <>{children}</>;
}
