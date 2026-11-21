// Passive round page controls; each feature owns its query/filter/page state.
import { Ionicons } from "@expo/vector-icons";
import { Text, View, useWindowDimensions } from "react-native";
import ScalePressable from "./ScalePressable";
import { clampPage, pageWindow } from "@/utils/pagination";
export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  busy = false,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  busy?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  if (totalPages <= 1) return null;
  const current = clampPage(currentPage, totalPages);
  const change = (page: number) => {
    if (!busy && page !== current) onPageChange(clampPage(page, totalPages));
  };
  return (
    <View
      className="gap-1 py-3"
      accessibilityLabel="Pagination"
      accessibilityState={{ busy }}
    >
      <View className="flex-row flex-wrap items-center justify-center">
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Previous page"
          accessibilityState={{ disabled: busy || current <= 1 }}
          disabled={busy || current <= 1}
          onPress={() => change(current - 1)}
          className="h-11 w-11 items-center justify-center"
        >
          <Ionicons
            name="chevron-back"
            size={18}
            color={busy || current <= 1 ? "#C8C8C8" : "#212121"}
            accessible={false}
          />
        </ScalePressable>
        {pageWindow(current, totalPages, width < 420 || fontScale > 1.2).map(
          (item) =>
            typeof item === "number" ? (
              <ScalePressable
                key={item}
                accessibilityRole="button"
                accessibilityLabel={`Page ${item}`}
                accessibilityState={{
                  selected: item === current,
                  disabled: busy || item === current,
                }}
                disabled={busy || item === current}
                onPress={() => change(item)}
                className="min-h-11 min-w-11 items-center justify-center"
              >
                <View
                  className={`min-h-9 min-w-9 items-center justify-center rounded-full border px-2 ${item === current ? "border-primaryGreen bg-primaryGreen" : "border-inputFieldBorder bg-white"}`}
                >
                  <Text
                    className={`font-PlusJakartaSans-medium-500 text-xs ${item === current ? "text-white" : "text-primaryBlack"}`}
                  >
                    {item}
                  </Text>
                </View>
              </ScalePressable>
            ) : (
              <Text
                key={item}
                accessible={false}
                className="px-1 text-primaryGray"
              >
                ...
              </Text>
            ),
        )}
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Next page"
          accessibilityState={{ disabled: busy || current >= totalPages }}
          disabled={busy || current >= totalPages}
          onPress={() => change(current + 1)}
          className="h-11 w-11 items-center justify-center"
        >
          <Ionicons
            name="chevron-forward"
            size={18}
            color={busy || current >= totalPages ? "#C8C8C8" : "#212121"}
            accessible={false}
          />
        </ScalePressable>
      </View>
      <Text className="text-center font-PlusJakartaSans-Regular text-[11px] text-primaryGray">
        Page {currentPage} of {totalPages}
      </Text>
    </View>
  );
}
