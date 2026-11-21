import LoadingPulse from "@/components/ui/LoadingPulse";
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import DataRegion from "@/components/ui/DataRegion";
// Shows horizontally scrollable upcoming subscription payments on Home.
import type { HomeSubscription } from "@/types/Home";
import { Pressable, ScrollView, Text, View } from "react-native";

interface HomeSubscriptionTrackingProps {
  subscriptions: HomeSubscription[];
  onSubscriptionPress: (subscription: HomeSubscription) => void;
  onSeeAll: () => void;
  loading?: boolean;
  error?: unknown;
  retry: () => void;
}

export const HomeSubscriptionTracking = ({
  subscriptions,
  onSubscriptionPress,
  onSeeAll,
  loading = false,
  error,
  retry,
}: HomeSubscriptionTrackingProps) => {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          Subscription Tracking
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See all subscriptions"
          hitSlop={8}
          onPress={onSeeAll}
        >
          <Text className="font-PlusJakartaSans-Regular text-[10px] text-[#454545] underline">
            See all
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <LoadingPulse
          accessibilityRole="progressbar"
          accessibilityLabel="Loading subscriptions"
          className="h-[60px] flex-row gap-2"
        >
          <View className="w-[186px] rounded-lg bg-inputField" />
          <View className="w-[186px] rounded-lg bg-inputField" />
        </LoadingPulse>
      ) : (
        <DataRegion error={error} retry={retry}>
          {subscriptions.length === 0 && (
            <Text className="font-PlusJakartaSans-Regular text-xs text-gray-500">
              No upcoming subscriptions.
            </Text>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2 pr-4"
          >
            {subscriptions.map((subscription) => {
              const Icon = subscription.icon;

              return (
                <Pressable
                  key={subscription.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${subscription.name} subscription`}
                  onPress={() => onSubscriptionPress(subscription)}
                  className="w-[186px] flex-row items-center rounded-lg border border-[#F0F0F0] bg-white p-3"
                >
                  <View
                    className="h-[30px] w-[30px] items-center justify-center rounded-md"
                    style={{ backgroundColor: subscription.iconBackground }}
                  >
                    {subscription.category ? (
                      <SubscriptionCategoryIcon
                        category={subscription.category}
                      />
                    ) : Icon ? (
                      <Icon />
                    ) : null}
                  </View>

                  <View className="ml-2 flex-1">
                    <Text
                      numberOfLines={1}
                      className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack"
                    >
                      {subscription.name}
                    </Text>

                    <Text
                      numberOfLines={1}
                      className="mt-1 font-PlusJakartaSans-Regular text-[8px] text-[#888888]"
                    >
                      Next Payment Date: {subscription.nextPaymentDate}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </DataRegion>
      )}
    </View>
  );
};
