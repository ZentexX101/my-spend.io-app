// Figma record review/results, backed exclusively by explicitly local preview records.
import MoreIcon from "@/assets/icons/ai/more.svg";
import EditIcon from "@/assets/icons/ai/rename.svg";
import FoodIcon from "@/assets/icons/ai/category-food.svg";
import ElectronicsIcon from "@/assets/icons/ai/category-electronics.svg";
import GroceriesIcon from "@/assets/icons/ai/category-groceries.svg";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  groupRecords,
  sumRecords,
  type AssistantMessage,
  type PreviewRecord,
  type RecordMode,
} from "@/utils/assistantPreview";
import { memo, useState } from "react";
import { Text, View } from "react-native";

export const previewMoney = (value: number) =>
  `৳${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
function CategorySymbol({ name }: { name: string }) {
  return name === "Food & Dining" ? (
    <FoodIcon />
  ) : name === "Electronics" ? (
    <ElectronicsIcon />
  ) : name === "Groceries" ? (
    <GroceriesIcon />
  ) : null;
}
function ItemRow({ name, amount }: { name: string; amount: number }) {
  return (
    <View className="min-h-10 flex-row items-center justify-between gap-3 border-b border-inputFieldBorder px-3 py-2">
      <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
        {name}
      </Text>
      <Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack">
        {previewMoney(amount)}
      </Text>
    </View>
  );
}
export default memo(function RecordResponseCard({
  message,
  onContinue,
  onRecord,
}: {
  message: AssistantMessage;
  onContinue: (id: string, mode: RecordMode) => void;
  onRecord: (messageId: string, record: PreviewRecord, edit: boolean) => void;
}) {
  const [selected, setSelected] = useState<RecordMode | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [error, setError] = useState("");
  const records = message.records ?? [];
  const groups = groupRecords(records);
  const review = message.kind === "review";
  const single = message.mode === "single";
  return (
    <View className="mt-3 w-full gap-3 rounded-lg bg-subtleSurface p-3">
      <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
        {review
          ? "Review and choose how to log them"
          : single
            ? "Expense Details"
            : message.mode === "segment"
              ? "Grouped expense preview"
              : "Multiple expense preview"}
      </Text>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
        Local design example · nothing has been saved
      </Text>
      {!records.length ? (
        <Text className="py-3 text-xs text-primaryGray">
          No expense records to review.
        </Text>
      ) : review ? (
        <>
          {groups.map((group) => (
            <View
              key={group.category}
              className="overflow-hidden rounded border border-inputFieldBorder bg-white"
            >
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={`${group.category} details`}
                accessibilityState={{ expanded: openGroup === group.category }}
                onPress={() =>
                  setOpenGroup(
                    openGroup === group.category ? null : group.category,
                  )
                }
                className="min-h-11 flex-row items-center justify-between gap-2 px-3"
              >
                <CategorySymbol name={group.category} />
                <Text className="flex-1 font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                  {group.category}
                </Text>
                <Text className="text-primaryGray">
                  {openGroup === group.category ? "⌃" : "⌄"}
                </Text>
              </ScalePressable>
              {openGroup === group.category && (
                <>
                  {group.records.map((item) => (
                    <ItemRow
                      key={item.id}
                      name={item.name}
                      amount={item.amount}
                    />
                  ))}
                  <ItemRow name="Total" amount={group.total} />
                </>
              )}
            </View>
          ))}
        </>
      ) : single ? (
        <View className="rounded border border-inputFieldBorder bg-white">
          <View className="gap-3 p-3">
            <Text className="text-xs text-primaryBlack">
              Expense Name:{" "}
              {records.length === 1 ? records[0].name : "Daily Expenses"}
            </Text>
            <Text className="text-xs text-primaryBlack">
              Categories:{" "}
              {groups.length === 1 ? groups[0].category : "Mixed Expenses"}
            </Text>
          </View>
          {records.length > 1 && (
            <>
              <ScalePressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpanded(!expanded)}
                className="min-h-11 justify-center bg-inputField px-3"
              >
                <Text className="text-xs text-primaryBlack">
                  Expense Overview {expanded ? "⌃" : "⌄"}
                </Text>
              </ScalePressable>
              {expanded &&
                records.map((item) => (
                  <ItemRow
                    key={item.id}
                    name={item.name}
                    amount={item.amount}
                  />
                ))}
            </>
          )}
          <View className="flex-row gap-2 p-2">
            <View className="flex-1">
              <CommonButton
                size="compact"
                variant="secondary"
                buttonText="Preview"
                onPressFunc={() => onRecord(message.id, records[0], false)}
              />
            </View>
            <View className="flex-1">
              <CommonButton
                size="compact"
                variant="secondary"
                buttonText="Edit"
                leadingIcon={<EditIcon color="#545454" />}
                onPressFunc={() => onRecord(message.id, records[0], true)}
              />
            </View>
          </View>
          {records.length > 1 && (
            <Text className="px-3 pb-3 text-[10px] text-primaryGray">
              Use the overview to inspect all items. Edit opens the individual
              items; no real merged record exists yet.
            </Text>
          )}
        </View>
      ) : (
        <View className="rounded border border-inputFieldBorder bg-white">
          {(message.mode === "segment"
            ? groups.map((group) => ({
                id: group.category,
                name: group.category,
                amount: group.total,
                items: group.records,
              }))
            : records.map((item) => ({
                id: item.id,
                name: item.name,
                amount: item.amount,
                items: [item],
              }))
          ).map((row) => (
            <View
              key={row.id}
              className="border-b border-inputFieldBorder px-3 py-2"
            >
              <View className="flex-row items-center gap-2">
                <CategorySymbol name={row.items[0]?.category ?? row.name} />
                <View className="flex-1">
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                    {row.name}
                  </Text>
                  <Text className="mt-1 text-[10px] text-primaryGray">
                    {row.items.map((item) => item.name).join(" · ")}
                  </Text>
                </View>
                <Text className="text-xs text-primaryBlack">
                  {previewMoney(row.amount)}
                </Text>
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel={`Actions for ${row.name}`}
                  onPress={() => setMenu(menu === row.id ? null : row.id)}
                  className="h-11 w-11 items-center justify-center"
                >
                  <MoreIcon color="#545454" />
                </ScalePressable>
              </View>
              {menu === row.id && (
                <View className="gap-1 rounded border border-inputFieldBorder bg-white p-2">
                  {row.items.map((item) => (
                    <View key={item.id} className="flex-row flex-wrap gap-2">
                      <CommonButton
                        size="compact"
                        variant="secondary"
                        buttonText={`Preview ${item.name}`}
                        onPressFunc={() => {
                          setMenu(null);
                          onRecord(message.id, item, false);
                        }}
                      />
                      <CommonButton
                        size="compact"
                        variant="secondary"
                        buttonText="Edit"
                        onPressFunc={() => {
                          setMenu(null);
                          onRecord(message.id, item, true);
                        }}
                      />
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      )}
      <View className="min-h-11 flex-row items-center justify-between gap-2 rounded bg-inputField px-3">
        <Text className="flex-1 font-PlusJakartaSans-SemiBold text-xs text-primaryBlack">
          Total Expenses
        </Text>
        <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryBlack">
          {previewMoney(sumRecords(records))}
        </Text>
      </View>
      {review && records.some((item) => item.amount >= 10000) && (
        <Text className="text-[10px] text-validationError">
          Includes a high-value item (
          {records.find((item) => item.amount >= 10000)?.name}). Preview uses
          the office reference threshold.
        </Text>
      )}
      {review && !!records.length && (
        <>
          <View className="flex-row flex-wrap gap-2">
            {(message.availableModes ?? []).map((mode) => (
              <ScalePressable
                key={mode}
                accessibilityRole="button"
                accessibilityState={{ selected: selected === mode }}
                onPress={() => {
                  setSelected(mode);
                  setError("");
                }}
                wrapperStyle={{ flexGrow: 1 }}
                className={`min-h-11 items-center justify-center rounded border px-2 ${selected === mode ? "border-primaryGreen bg-primaryGreen" : "border-inputFieldBorder bg-white"}`}
              >
                <Text
                  className={`font-PlusJakartaSans-Regular text-xs capitalize ${selected === mode ? "text-white" : "text-primaryBlack"}`}
                >
                  {mode}
                </Text>
                {message.recommendedMode === mode && (
                  <Text
                    className={`text-[9px] ${selected === mode ? "text-white" : "text-primaryGreen"}`}
                  >
                    Recommended
                  </Text>
                )}
              </ScalePressable>
            ))}
          </View>
          {!!error && (
            <Text
              accessibilityLiveRegion="polite"
              className="text-xs text-validationError"
            >
              {error}
            </Text>
          )}
          <CommonButton
            buttonText="Continue preview"
            onPressFunc={() => {
              if (!selected)
                setError(
                  "Choose Single, Multiple or Segment from the available options.",
                );
              else onContinue(message.id, selected);
            }}
          />
        </>
      )}
    </View>
  );
});
