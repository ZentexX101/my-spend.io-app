// Small report sections mirror the active website without mounting full Reports pages.
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { previewMoney } from "@/components/Assistant/RecordResponseCard";
import {
  groupRecords,
  sumRecords,
  type PreviewRecord,
} from "@/utils/assistantPreview";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Svg, { Line, Polyline } from "react-native-svg";

type Section = "table" | "summary" | "comparison" | "insights" | "bar" | "line";
export default function ReportResponse({
  records,
  onViewAll,
}: {
  records: PreviewRecord[];
  onViewAll: () => void;
}) {
  const [section, setSection] = useState<Section>("table");
  const [wide, setWide] = useState(false);
  const total = sumRecords(records);
  const groups = groupRecords(records);
  const maximum = Math.max(1, ...groups.map((item) => item.total));
  return (
    <View className="mt-3 w-full gap-3 rounded-lg bg-subtleSurface p-3">
      <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
        Expense report example
      </Text>
      <Text className="text-[10px] text-primaryGray">
        Sample data · report sections match website capabilities
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {(
          [
            "table",
            "summary",
            "comparison",
            "insights",
            "bar",
            "line",
          ] as Section[]
        ).map((value) => (
          <ScalePressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: section === value }}
            onPress={() => setSection(value)}
            className={`min-h-11 justify-center rounded border px-2 ${section === value ? "border-primaryGreen bg-lightPrimaryGreen" : "border-inputFieldBorder bg-white"}`}
          >
            <Text className="text-xs capitalize text-primaryBlack">
              {value}
            </Text>
          </ScalePressable>
        ))}
      </View>
      {!records.length ? (
        <Text className="py-3 text-xs text-primaryGray">
          No report data available.
        </Text>
      ) : (
        <>
          {section === "table" && (
            <>
              <ScalePressable
                accessibilityRole="button"
                onPress={() => setWide(!wide)}
                className="min-h-11 justify-center"
              >
                <Text className="text-xs text-primaryGreen">
                  {wide ? "Hide category column" : "Show category column"}
                </Text>
              </ScalePressable>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator
                nestedScrollEnabled
              >
                <View style={{ minWidth: wide ? 420 : 260 }}>
                  <View className="flex-row bg-inputField px-2 py-3">
                    <Text className="w-8 text-xs text-primaryGray">No.</Text>
                    <Text className="w-28 text-xs text-primaryGray">Name</Text>
                    {wide && (
                      <Text className="w-32 text-xs text-primaryGray">
                        Category
                      </Text>
                    )}
                    <Text className="w-24 text-right text-xs text-primaryGray">
                      Amount
                    </Text>
                  </View>
                  {records.map((record, index) => (
                    <View
                      key={record.id}
                      className="min-h-11 flex-row items-center border-b border-inputFieldBorder bg-white px-2 py-2"
                    >
                      <Text className="w-8 text-xs text-primaryBlack">
                        {index + 1}
                      </Text>
                      <Text className="w-28 pr-2 text-xs text-primaryBlack">
                        {record.name}
                      </Text>
                      {wide && (
                        <Text className="w-32 pr-2 text-xs text-primaryBlack">
                          {record.category}
                        </Text>
                      )}
                      <Text className="w-24 text-right text-xs text-primaryBlack">
                        {previewMoney(record.amount)}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </>
          )}
          {section === "summary" && (
            <View className="gap-3 rounded bg-white p-3">
              <Text className="text-xs text-primaryBlack">
                Total: {previewMoney(total)}
              </Text>
              <Text className="text-xs text-primaryBlack">
                Records: {records.length}
              </Text>
              <Text className="text-xs text-primaryBlack">
                Average: {previewMoney(total / records.length)}
              </Text>
              <Text className="text-xs text-primaryBlack">
                Categories: {groups.length}
              </Text>
            </View>
          )}
          {section === "comparison" && (
            <View className="gap-2 rounded bg-white p-3">
              <Text className="text-xs text-primaryGray">
                Illustrative periods only
              </Text>
              <Text className="text-xs text-primaryBlack">
                Current: {previewMoney(total)}
              </Text>
              <Text className="text-xs text-primaryBlack">
                Previous: {previewMoney(0)}
              </Text>
              <Text className="text-xs text-primaryBlack">
                Difference: +{previewMoney(total)}
              </Text>
              <Text className="text-xs text-primaryGreen">
                New spending in this example
              </Text>
            </View>
          )}
          {section === "insights" && (
            <View className="gap-2 rounded bg-white p-3">
              <Text className="text-xs text-primaryBlack">
                {records.length} sample records across {groups.length}{" "}
                categories.
              </Text>
              <Text className="text-xs leading-5 text-primaryGray">
                This is a presentation example, not a generated AI insight or
                financial recommendation.
              </Text>
            </View>
          )}
          {section === "bar" && (
            <View className="gap-4 rounded bg-white p-3">
              {groups.map((group) => (
                <View key={group.category} className="gap-2">
                  <Text className="text-xs text-primaryBlack">
                    {group.category} · {previewMoney(group.total)}
                  </Text>
                  <View className="h-4 rounded bg-inputField">
                    <View
                      className="h-4 rounded bg-primaryGreen"
                      style={{ width: `${(group.total / maximum) * 100}%` }}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
          {section === "line" && (
            <View className="gap-3 rounded bg-white p-3">
              <Text className="text-xs text-primaryGray">
                Sample amounts by item (not a date series)
              </Text>
              <Svg
                width="100%"
                height={130}
                viewBox="0 0 280 130"
                accessibilityLabel="Sample record amount chart"
              >
                <Line x1={8} y1={120} x2={272} y2={120} stroke="#ECECEC" />
                <Polyline
                  points={records
                    .map(
                      (item, index) =>
                        `${8 + (index * 264) / Math.max(1, records.length - 1)},${120 - (item.amount / Math.max(1, ...records.map((record) => record.amount))) * 110}`,
                    )
                    .join(" ")}
                  fill="none"
                  stroke="#00A46B"
                  strokeWidth={2}
                />
              </Svg>
              <Text className="text-[10px] text-primaryGray">
                {records.map((record) => record.name).join(" · ")}
              </Text>
            </View>
          )}
        </>
      )}
      <CommonButton
        size="compact"
        variant="secondary"
        buttonText="View actual expense log →"
        onPressFunc={onViewAll}
      />
      <Text className="text-[10px] text-primaryGray">
        The expense log opens your real local records, not this sample.
      </Text>
    </View>
  );
}
