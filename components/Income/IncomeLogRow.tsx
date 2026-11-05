// Renders a log entry and measures its action button only when requested.
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import type { IncomeEntry } from "@/types/Income";
import { parseDateOnly } from "@/utils/date";
import { formatIncomeAmount } from "@/utils/income";
import { useRef } from "react";
import { Text, View, type LayoutRectangle } from "react-native";

interface IncomeLogRowProps {
  entry: IncomeEntry;
  onActions: (entry: IncomeEntry, windowAnchor: LayoutRectangle) => void;
}

export default function IncomeLogRow({ entry, onActions }: IncomeLogRowProps) {
  const actionRef = useRef<View>(null);
  return (
    <View className="mb-2 flex-row items-center gap-2 rounded border border-inputFieldBorder bg-white p-3">
      <IncomeSourceIcon source={entry.source} />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
          {entry.source.name}
        </Text>
        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          {parseDateOnly(entry.date)?.toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
          })}
        </Text>
      </View>
      <Text className="shrink font-PlusJakartaSans-medium-500 text-sm text-primaryGreen">
        {formatIncomeAmount(entry.amount)}
      </Text>
      <View ref={actionRef} collapsable={false}>
        <IncomeIconButton
          appearance="plain"
          iconSize={16}
          icon="ellipsis-vertical"
          label={`Actions for ${entry.source.name} income`}
          onPress={() =>
            actionRef.current?.measureInWindow((x, y, width, height) =>
              onActions(entry, { x, y, width, height }),
            )
          }
        />
      </View>
    </View>
  );
}
