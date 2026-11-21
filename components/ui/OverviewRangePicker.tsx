// Reuses the accepted range calendar without changing form/calendar timing.
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import { Modal, Pressable, useWindowDimensions } from "react-native";
export default function OverviewRangePicker({
  value,
  onApply,
  onClose,
}: {
  value: { startDate: string; endDate: string };
  onApply: (range: { startDate: string; endDate: string }) => void;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Close date range"
        onPress={onClose}
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "rgba(0,0,0,0.15)",
        }}
      />
      <CalendarDatePicker
        mode="range"
        overviewInteraction
        value={value}
        anchor={{ x: width / 2, y: height / 4, width: 0, height: 0 }}
        viewportHeight={height}
        viewportWidth={width}
        bottomClearance={24}
        onClose={onClose}
        onApply={onApply}
      />
    </Modal>
  );
}
