// Displays the nearest local reminder using a fixed office-style alert-type icon.
// This component does not schedule notifications, SMS or calls.
import ExpenseIcon from "@/assets/icons/transactions/alert-type-expense.svg";
import ProductIcon from "@/assets/icons/transactions/alert-type-product.svg";
import LoanIcon from "@/assets/icons/transactions/alert-type-loan.svg";
import SubscriptionIcon from "@/assets/icons/transactions/alert-type-subscription.svg";
import ScalePressable from "@/components/ui/ScalePressable";
import TransactionEmptyState from "@/components/Transactions/TransactionEmptyState";
import { getNotificationCountdown } from "@/utils/notification";
import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";
import Animated, {
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
const EXPANSION_LAYOUT = LinearTransition.duration(180).reduceMotion(
  ReduceMotion.System,
);

const ALERT_ICONS = {
  expense: ExpenseIcon,
  product: ProductIcon,
  loan: LoanIcon,
  subscription: SubscriptionIcon,
};

export interface UpcomingAlertItem {
  id: string;
  title: string;
  subtitle?: string;
  scheduledAt: number;
}

export default function UpcomingAlertSection({
  alerts,
  alertType,
  categoryLabel,
  emptyMessage,
  title = "Upcoming Alert",
  expandable = false,
}: {
  alerts: UpcomingAlertItem[];
  alertType: keyof typeof ALERT_ICONS;
  categoryLabel: string;
  emptyMessage: string;
  title?: string;
  expandable?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [expanded, setExpanded] = useState(false);
  const Icon = ALERT_ICONS[alertType];

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;

    const refresh = () => setNow(Date.now());

    const stopTimer = () => {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    const startTimer = () => {
      stopTimer();
      refresh();
      timer = setInterval(refresh, 30_000);
    };

    if (AppState.currentState === "active") startTimer();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") startTimer();
      else stopTimer();
    });

    return () => {
      stopTimer();
      subscription.remove();
    };
  }, []);

  // One clock serves every row. Copy/filter before sorting; provider arrays stay untouched.
  const upcoming = alerts
    .filter(
      (alert) => Number.isFinite(alert.scheduledAt) && alert.scheduledAt > now,
    )
    .sort(
      (first, second) =>
        first.scheduledAt - second.scheduledAt ||
        first.id.localeCompare(second.id),
    );
  const visible = expandable && expanded ? upcoming : upcoming.slice(0, 1);

  return (
    <Animated.View
      layout={expandable ? EXPANSION_LAYOUT : undefined}
      className="gap-2"
    >
      {!!title && (
        <View className="flex-row items-center justify-between gap-2">
          <Text
            accessibilityRole="header"
            className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack"
          >
            {title}
          </Text>
          {expandable && upcoming.length > 1 && (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={
                expanded ? "Show nearest renewal" : "Show all upcoming renewals"
              }
              accessibilityState={{ expanded }}
              onPress={() => setExpanded((value) => !value)}
              className="min-h-11 min-w-11 items-end justify-center"
            >
              <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryGreen">
                {expanded ? "See Less" : "See All"}
              </Text>
            </ScalePressable>
          )}
        </View>
      )}

      {upcoming.length === 0 ? (
        <TransactionEmptyState message={emptyMessage} />
      ) : (
        <View className="gap-3">
          {visible.map((item) => {
            const countdown = getNotificationCountdown(item.scheduledAt, now);
            return (
              <View
                key={item.id}
                className="min-h-[68px] flex-row flex-wrap items-center gap-2 rounded-lg border border-productAppliances bg-alertSurface p-2"
              >
                <View className="min-w-[140px] flex-1 flex-row items-center gap-1.5">
                  <View className="h-[50px] w-[50px] items-center justify-center rounded-md bg-productAppliances">
                    <Icon width={25} height={25} />
                  </View>

                  <View className="min-w-0 flex-1 gap-1">
                    <View className="self-start rounded bg-alertBadge px-2 py-1">
                      <Text className="font-PlusJakartaSans-Regular text-[8px] text-alertBadgeText">
                        {categoryLabel}
                      </Text>
                    </View>

                    <Text
                      numberOfLines={2}
                      className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack"
                    >
                      {item.title}
                    </Text>

                    {item.subtitle ? (
                      <Text
                        numberOfLines={2}
                        className="font-PlusJakartaSans-Regular text-[8px] text-primaryGray"
                      >
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View
                  accessible
                  accessibilityLabel={`Reminder in ${countdown[0].value} days, ${countdown[1].value} hours and ${countdown[2].value} minutes`}
                  className="w-[110px] shrink-0 flex-row gap-1"
                >
                  {countdown.map((item) => (
                    <View
                      key={item.label}
                      className="flex-1 items-center rounded border border-inputFieldBorder bg-white px-1 py-1.5"
                    >
                      <Text className="font-PlusJakartaSans-medium-500 text-[10px] text-primaryBlack">
                        {String(item.value).padStart(2, "0")}
                      </Text>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        className="w-full text-center font-PlusJakartaSans-Regular text-[6px] text-primaryGray"
                      >
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Animated.View>
  );
}
