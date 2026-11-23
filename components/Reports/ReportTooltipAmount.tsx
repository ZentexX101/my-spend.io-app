import { Text } from "react-native";

// Reserve room for the label; fit the complete formatted amount on one line.
export default function ReportTooltipAmount({
  value,
  total = false,
  muted = false,
}: {
  value: string;
  total?: boolean;
  muted?: boolean;
}) {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.1}
      style={{ maxWidth: "75%", flexShrink: 1, textAlign: "right" }}
      className={`text-[9px] ${
        total ? "font-PlusJakartaSans-medium-500" : "font-PlusJakartaSans-Regular"
      } ${muted ? "text-primaryGray" : "text-primaryBlack"}`}
    >
      {value}
    </Text>
  );
}
