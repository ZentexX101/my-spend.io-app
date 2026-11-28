// Replay the shared data-body skeleton without discarding mounted detail/draft state.
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import DataRegion from "./DataRegion";

export default function ReadLoadingRegion({
  loading,
  children,
  placeholder,
}: {
  loading: boolean;
  children: ReactNode;
  placeholder?: ReactNode;
}) {
  const [height, setHeight] = useState(0);
  return (
    <View style={loading && height ? { minHeight: height } : undefined}>
      {loading && (placeholder ?? <DataRegion loading retry={() => {}} />)}
      <View
        style={loading ? { display: "none" } : undefined}
        accessibilityElementsHidden={loading}
        importantForAccessibility={loading ? "no-hide-descendants" : "auto"}
        onLayout={(event) => {
          if (!loading && event.nativeEvent.layout.height > 0)
            setHeight(event.nativeEvent.layout.height);
        }}
      >
        {children}
      </View>
    </View>
  );
}
