// Render only the agent's actual report sections; no sample series or duplicated report API calls.
import { useEffect, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { BarChart, LineChart } from "react-native-gifted-charts";
import type { AiObject } from "@/utils/assistantData";
import { useReducedMotion } from "react-native-reanimated";
import { useAuth } from "@/providers/AuthContexProvider";

function Values({ data, depth = 0 }: { data: unknown; depth?: number }) {
  if (depth > 5)
    return (
      <Text className="text-xs">Additional nested data is not displayed.</Text>
    );
  if (data === null || data === undefined) return null;
  if (typeof data !== "object")
    return (
      <Text selectable className="text-xs leading-5 text-primaryBlack">
        {String(data)}
      </Text>
    );
  return (
    <View className="gap-2">
      {Object.entries(data).map(([key, value]) => (
        <View key={key} className="gap-1">
          {!Array.isArray(data) && (
            <Text className="text-xs text-primaryGray">
              {key.replace(/([A-Z])/g, " $1")}
            </Text>
          )}
          {typeof value === "object" && value !== null ? (
            <Values data={value} depth={depth + 1} />
          ) : (
            <Text selectable className="text-sm">
              {String(value ?? "")}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}
function ReportChart({ section }: { section: AiObject }) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const rows = Array.isArray(section.data) ? section.data : [];
  const valid = rows.every((row) =>
    Number.isFinite(
      Number(row.currentAmount ?? row.amount ?? row[section.dataKey]),
    ),
  );
  if (!valid || !rows.length)
    return (
      <Text className="text-xs">No supported chart series was returned.</Text>
    );
  const data = rows.map((row) => ({
    value: Number(row.currentAmount ?? row.amount ?? row[section.dataKey]),
    label: String(row[section.labelKey] || row.label || ""),
  }));
  const prior = rows.every(
    (row) =>
      row.previousAmount !== null &&
      row.previousAmount !== undefined &&
      Number.isFinite(Number(row.previousAmount)),
  )
    ? rows.map((row) => ({
        value: Number(row.previousAmount),
        label: String(row[section.labelKey] || row.label || ""),
      }))
    : undefined;
  return (
    <View style={{ height: 240, overflow: "hidden" }}>
      {ready ? (
        section.type === "line_chart" ? (
          <LineChart
            data={data}
            data2={prior}
            width={Math.max(160, width - 110)}
            height={180}
            color="#00A46B"
            color2="#858585"
            isAnimated={!reduced}
            animationDuration={500}
          />
        ) : (
          <BarChart
            data={
              prior
                ? data.flatMap((point, index) => [
                    point,
                    { ...prior[index], label: "", frontColor: "#858585" },
                  ])
                : data
            }
            width={Math.max(160, width - 110)}
            height={180}
            frontColor="#00A46B"
            isAnimated={!reduced}
            animationDuration={500}
          />
        )
      ) : (
        <View
          accessibilityLabel="Preparing chart"
          className="h-48 rounded-lg bg-inputField"
        />
      )}
    </View>
  );
}
export default function AgentReport({ report }: { report: AiObject }) {
  const { user } = useAuth();
  const sections = Array.isArray(report.ui?.sections) ? report.ui.sections : [];
  return (
    <View className="gap-4 rounded-lg border border-inputFieldBorder p-3">
      <Text className="font-PlusJakartaSans-SemiBold text-sm">
        {report.title || "Report"}
      </Text>
      <Text className="text-[10px] text-primaryGray">
        Currency: {user?.currency || "BDT"}
      </Text>
      {!!report.message && (
        <Text className="text-xs">{String(report.message)}</Text>
      )}
      {!sections.length && (
        <Text className="text-xs text-primaryGray">
          No report sections were returned.
        </Text>
      )}
      {sections.map((section: AiObject, index: number) => (
        <View key={index} className="gap-2">
          {!!section.title && (
            <Text className="text-sm">{String(section.title)}</Text>
          )}
          {["line_chart", "bar_chart"].includes(section.type) ? (
            <ReportChart section={section} />
          ) : [
              "summary_cards",
              "comparison_cards",
              "insights",
              "table",
            ].includes(section.type) ? (
            <Values data={section.data} />
          ) : (
            <Text className="text-xs text-primaryGray">
              This report section is not supported yet.
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}
