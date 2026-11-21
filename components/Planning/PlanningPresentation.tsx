// Stateless Budget/Notes surfaces: callers retain every query, calculation and action.
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import { Text, View } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Tone = "neutral" | "mint" | "warning" | "danger";
const surfaces: Record<Tone, string> = {
  neutral: "border-inputFieldBorder bg-white",
  mint: "border-lightPrimaryGreen bg-lightPrimaryGreen",
  warning: "border-alertBadge bg-alertSurface",
  danger: "border-destructiveLight bg-destructiveLight",
};
const labels: Record<string, string> = {
  on_track: "On track",
  warning: "Near limit",
  over_budget: "Over budget",
  unbudgeted: "Unbudgeted",
  not_started: "Not started",
  active: "Active",
  shopping: "Shopping",
  completed: "Completed",
  archived: "Archived",
};

export function PlanningCard({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return (
    <View className={`gap-3 rounded-2xl border p-4 ${surfaces[tone]}`}>
      {children}
    </View>
  );
}

export function PlanningHeading({
  title,
  description,
  icon,
  accessory,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  accessory?: ReactNode;
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-3">
      {icon && (
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-lightPrimaryGreen">
          <Ionicons name={icon} size={20} color="#00A46B" accessible={false} />
        </View>
      )}
      <View className="min-w-[100px] flex-1 gap-1">
        <Text
          accessibilityRole="header"
          className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
        >
          {title}
        </Text>
        {description && (
          <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
            {description}
          </Text>
        )}
      </View>
      {accessory}
    </View>
  );
}

export function PlanningBadge({
  status,
  tone,
}: {
  status: string;
  tone?: Tone;
}) {
  const color =
    tone ??
    (status === "over_budget"
      ? "danger"
      : status === "warning" || status === "unbudgeted"
        ? "warning"
        : ["on_track", "shopping", "completed"].includes(status)
          ? "mint"
          : "neutral");
  return (
    <View
      className={`self-start rounded-full border px-2.5 py-1 ${surfaces[color]}`}
    >
      <Text
        className={`font-PlusJakartaSans-medium-500 text-[11px] ${color === "danger" ? "text-destructive" : color === "warning" ? "text-alertBadgeText" : color === "mint" ? "text-primaryGreen" : "text-primaryGray"}`}
      >
        {labels[status] ?? status}
      </Text>
    </View>
  );
}

export function PlanningStats({
  metrics,
}: {
  metrics: { label: string; value: string }[];
}) {
  return (
    <View className="flex-row flex-wrap gap-3">
      {metrics.map(({ label, value }) => (
        <View
          key={label}
          className="min-w-[120px] flex-1 basis-[44%] gap-1 rounded-xl border border-inputFieldBorder bg-white p-3"
        >
          <Text className="font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
            {label}
          </Text>
          <Text className="font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function PlanningEmpty({
  title,
  message,
  icon = "document-text-outline",
  children,
}: {
  title: string;
  message: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <PlanningCard>
      <View className="items-center gap-3 py-4">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-lightPrimaryGreen">
          <Ionicons name={icon} size={24} color="#00A46B" accessible={false} />
        </View>
        <Text className="text-center font-PlusJakartaSans-SemiBold text-base text-primaryBlack">
          {title}
        </Text>
        <Text className="text-center font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
          {message}
        </Text>
      </View>
      {children}
    </PlanningCard>
  );
}

export function PlanningSteps({
  step,
  labels: steps,
}: {
  step: number;
  labels: string[];
}) {
  return (
    <PlanningCard>
      <View
        className="flex-row items-center gap-2"
        accessibilityLabel={`Step ${step + 1} of ${steps.length}`}
      >
        {steps.map((label, index) => (
          <View key={label} className="flex-1 gap-2">
            <View
              className={`h-1 rounded-full ${index <= step ? "bg-primaryGreen" : "bg-inputField"}`}
            />
            <Text
              className={`font-PlusJakartaSans-medium-500 text-[11px] ${index === step ? "text-primaryGreen" : "text-primaryGray"}`}
            >
              {index + 1}. {label}
            </Text>
          </View>
        ))}
      </View>
    </PlanningCard>
  );
}

export function PlanningCheck({
  checked,
  switchStyle = false,
}: {
  checked: boolean;
  switchStyle?: boolean;
}) {
  if (switchStyle)
    return (
      <View
        accessible={false}
        className={`h-6 w-10 justify-center rounded-full px-0.5 ${checked ? "items-end bg-primaryGreen" : "items-start bg-dividerLine"}`}
      >
        <View className="h-5 w-5 rounded-full bg-white" />
      </View>
    );
  return (
    <View
      accessible={false}
      className={`h-5 w-5 items-center justify-center rounded-md border ${checked ? "border-primaryGreen bg-primaryGreen" : "border-dividerLine bg-white"}`}
    >
      {checked && <Ionicons name="checkmark" size={15} color="white" />}
    </View>
  );
}
