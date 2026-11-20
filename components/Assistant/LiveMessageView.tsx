import { memo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  aiRecords,
  aiRecordTarget,
  decode,
  unwrapAiRecord,
  type AiMessage,
  type AiObject,
} from "@/utils/assistantData";
import { useAuth } from "@/providers/AuthContexProvider";
import AgentReport from "./AgentReport";

export default memo(function LiveMessageView({
  message,
  active,
  busy,
  onChoice,
  onRecord,
  onViewAll,
}: {
  message: AiMessage;
  active: boolean;
  busy: boolean;
  onChoice: (message: AiMessage, action: string, name?: string) => void;
  onRecord: (record: AiObject, edit: boolean) => void;
  onViewAll: () => void;
}) {
  const [name, setName] = useState("");
  const { user } = useAuth();
  const data = message.payload;
  const choices = data?.flow_type === "record_choice_required";
  const taxonomy = data?.flow_type === "taxonomy_choice_required";
  const records = aiRecords(data);
  const button = (label: string, action: string, value?: string) => (
    <ScalePressable
      key={action + label}
      disabled={!active || busy}
      onPress={() => onChoice(message, action, value)}
      className={`min-h-11 justify-center rounded border border-inputFieldBorder px-3 ${active && !busy ? "bg-white" : "opacity-40"}`}
    >
      <Text className="text-xs text-primaryGreen">{label}</Text>
    </ScalePressable>
  );
  return (
    <View
      className={`mb-6 gap-3 ${message.role === "user" ? "rounded-lg bg-subtleSurface p-3" : ""}`}
    >
      <Text className="font-PlusJakartaSans-SemiBold text-xs text-primaryGray">
        {message.role === "user" ? "You" : "My Spend AI"}
      </Text>
      {!!message.image && (
        <Image
          source={{ uri: message.image }}
          style={{ height: 150, width: 180 }}
          contentFit="contain"
        />
      )}
      {!!message.text && (
        <Text selectable className="text-sm leading-6 text-primaryBlack">
          {message.text}
        </Text>
      )}
      {choices && (
        <View className="gap-2">
          <Text className="text-sm">How should these records be saved?</Text>
          {button("One combined record", "single_record")}
          {button("Separate records", "multiple_records")}
          {button("Grouped records", "segment_records")}
        </View>
      )}
      {taxonomy && (
        <View className="gap-2 rounded-lg bg-subtleSurface p-3">
          <Text className="text-sm">
            Choose a {data.field_name || "category"}:{" "}
            {data.original_value || ""}
          </Text>
          {(Array.isArray(data.suggestions) ? data.suggestions : []).map(
            (item: AiObject, index: number) => (
              <View key={index}>
                {button(
                  item.name || item.label || "",
                  "select_existing_taxonomy",
                  item.name || item.label,
                )}
              </View>
            ),
          )}
          <TextInput
            accessibilityLabel="New category or payment method"
            value={name}
            onChangeText={setName}
            editable={active && !busy}
            maxLength={100}
            placeholder="New name"
            className="min-h-11 rounded border border-inputFieldBorder bg-white px-3 text-sm"
          />
          {!!name.trim() &&
            button("Create and continue", "create_new_taxonomy", name)}
        </View>
      )}
      {(choices || taxonomy) && !active && (
        <Text className="text-xs text-primaryGray">
          This earlier choice is no longer active.
        </Text>
      )}
      {records.map((raw, index) => {
        const row = unwrapAiRecord(raw);
        const target = aiRecordTarget(row);
        return (
          <View
            key={index}
            className="gap-2 rounded-lg border border-inputFieldBorder bg-subtleSurface p-3"
          >
            <Text className="text-sm">
              {row.expenseName ||
                row.incomeName ||
                row.productName ||
                row.subscriptionName ||
                row.name ||
                raw.query ||
                "Record"}
            </Text>
            {typeof (row.amount ?? row.price) === "number" && (
              <Text className="text-sm">
                {row.amount ?? row.price} {user?.currency}
              </Text>
            )}
            {!!row.category && (
              <Text className="text-xs text-primaryGray">
                {String(row.category)}
              </Text>
            )}
            {Array.isArray(row.expenseItems) &&
              row.expenseItems.map((item: AiObject, itemIndex: number) => (
                <Text key={itemIndex} className="text-xs">
                  {item.name || item.expenseName || item.query || "Item"}
                  {typeof item.amount === "number" ? `: ${item.amount}` : ""}
                </Text>
              ))}
            {!!raw.status && (
              <Text className="text-xs text-primaryGray">{raw.status}</Text>
            )}
            {target && (
              <View className="flex-row gap-5">
                <ScalePressable
                  onPress={() => onRecord(row, false)}
                  className="min-h-11 justify-center"
                >
                  <Text className="text-xs text-primaryGreen">
                    View details
                  </Text>
                </ScalePressable>
                <ScalePressable
                  onPress={() => onRecord(row, true)}
                  className="min-h-11 justify-center"
                >
                  <Text className="text-xs text-primaryGreen">Edit</Text>
                </ScalePressable>
              </View>
            )}
          </View>
        );
      })}
      {message.bulk?.map((row, index) => (
        <View
          key={index}
          className="gap-1 rounded border border-inputFieldBorder p-3"
        >
          <Text className="text-xs">{row.query}</Text>
          <Text className="text-xs text-primaryGray">
            {row.status || "pending"}
          </Text>
          {typeof row.response === "string" && !decode(row.response) && (
            <Text selectable className="text-sm">
              {row.response}
            </Text>
          )}
          {!!decode(row.response)?.message && (
            <Text className="text-sm">
              {String(decode(row.response)?.message)}
            </Text>
          )}
          {aiRecordTarget(unwrapAiRecord(row)) && (
            <ScalePressable
              onPress={() => onRecord(unwrapAiRecord(row), false)}
              className="min-h-11 justify-center"
            >
              <Text className="text-xs text-primaryGreen">
                View saved record
              </Text>
            </ScalePressable>
          )}
          {Array.isArray(row.missing_fields) &&
            row.missing_fields.length > 0 && (
              <Text className="text-xs">
                Required: {row.missing_fields.join(", ")}
              </Text>
            )}
        </View>
      ))}
      {data?.flow_type === "dynamic_report" && <AgentReport report={data} />}
      {data?.data &&
        [
          "totalIncome",
          "totalExpense",
          "remainingBalance",
          "averageDailyExpenses",
          "averageMonthlyExpenses",
          "totalCost",
          "totalExpenses",
        ].some((key) => typeof data.data[key] === "number") && (
          <AgentReport
            report={{
              title: "Summary",
              ui: {
                sections: [
                  {
                    type: "summary_cards",
                    data: Object.fromEntries(
                      Object.entries(data.data).filter(
                        ([, value]) => typeof value === "number",
                      ),
                    ),
                  },
                ],
              },
            }}
          />
        )}
      {Array.isArray(data?.data?.expenses) && !data.data.expenses.length && (
        <Text className="text-xs text-primaryGray">
          No matching records found.
        </Text>
      )}
      {!!(
        data?.report_followup || data?.followup?.flow_type === "dynamic_report"
      ) && <AgentReport report={data.report_followup || data.followup} />}
      {message.role === "assistant" &&
        !message.text &&
        !choices &&
        !taxonomy &&
        !records.length &&
        !message.bulk?.length &&
        data?.flow_type !== "dynamic_report" && (
          <Text className="text-xs text-primaryGray">
            This saved response has no supported display content. Check the
            relevant log for its result.
          </Text>
        )}
      {message.role === "assistant" &&
        ["read", "update", "delete"].includes(data?.what_user_wants) && (
          <ScalePressable
            onPress={onViewAll}
            className="min-h-11 justify-center"
          >
            <Text className="text-xs text-primaryGreen">View records</Text>
          </ScalePressable>
        )}
    </View>
  );
});
