import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Horizontal upcoming renewals; data and ordering belong to the caller.
import EducationIcon from "@/assets/icons/home/subscription-coursera.svg";
import DigitalIcon from "@/assets/icons/home/subscription-figma.svg";
import FinanceIcon from "@/assets/icons/transactions/subscription-category-finance.svg";
import GamingIcon from "@/assets/icons/transactions/subscription-category-gaming.svg";
import ProductivityIcon from "@/assets/icons/transactions/subscription-category-productivity.svg";
import FitnessIcon from "@/assets/icons/transactions/product-category-fitness.svg";
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import InlineRetry from "@/components/ui/InlineRetry";
import LoadingPulse from "@/components/ui/LoadingPulse";
import ScalePressable from "@/components/ui/ScalePressable";
import type { HomeSubscription } from "@/types/Home";
import { Image } from "expo-image";
import { ScrollView, Text, View } from "react-native";

interface HomeSubscriptionTrackingProps {
  subscriptions: HomeSubscription[];
  onSubscriptionPress: (subscription: HomeSubscription) => void;
  onSeeAll: () => void;
  loading?: boolean;
  error?: unknown;
  retry: () => void;
}

const CATEGORY_ARTWORK = {
  digital: {
    Icon: DigitalIcon,
    background: "bg-productElectronics",
    size: 16,
  },
  education: {
    Icon: EducationIcon,
    background: "bg-subscriptionEducation",
    size: 16,
  },
  gaming: {
    Icon: GamingIcon,
    background: "bg-productAppliances",
    size: 20,
  },
  productivity: {
    Icon: ProductivityIcon,
    background: "bg-productComputers",
    size: 20,
  },
  finance: {
    Icon: FinanceIcon,
    background: "bg-productTools",
    size: 20,
  },
  fitness: {
    Icon: FitnessIcon,
    background: "bg-productFitness",
    size: 20,
  },
};

function SubscriptionLogo({
  subscription,
}: {
  subscription: HomeSubscription;
}) {
  const category = subscription.category;
  const key = category?.iconKey;

  const artwork =
    key && key in CATEGORY_ARTWORK
      ? CATEGORY_ARTWORK[key as keyof typeof CATEGORY_ARTWORK]
      : undefined;

  const Icon = subscription.icon ?? artwork?.Icon;
  const size = subscription.icon ? 16 : (artwork?.size ?? 16);
  const hasImage = !!category?.imageUrl;

  // These exports already contain their coloured backgrounds.
  const completeArtwork =
    !hasImage &&
    !Icon &&
    !!category &&
    (key === "entertainment" || key === "others");

  const isInitial = !hasImage && !Icon && !completeArtwork;
  const initialBackground = useCustomInitialBackground(
    "Subscription",
    category ?? { name: subscription.name },
    isInitial,
  );
  const tint =
    category?.color && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(category.color)
      ? category.color
      : undefined;

  return (
    <View
      className={`h-[30px] w-[30px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] ${
        completeArtwork
          ? "bg-transparent"
          : hasImage || !artwork
            ? "bg-inputField"
            : artwork.background
      }`}
      style={isInitial ? { backgroundColor: initialBackground } : undefined}
    >
      {tint && !isInitial && !completeArtwork && (hasImage || !artwork) && (
        <View
          pointerEvents="none"
          className="absolute inset-0"
          style={{ backgroundColor: tint, opacity: 0.15 }}
        />
      )}

      {hasImage ? (
        <Image
          source={{ uri: category!.imageUrl }}
          contentFit="contain"
          style={{ width: 16, height: 16 }}
        />
      ) : Icon ? (
        <View
          style={{
            width: size,
            height: size,
            transform: [{ scale: 16 / size }],
          }}
        >
          <Icon />
        </View>
      ) : completeArtwork ? (
        <SubscriptionCategoryIcon category={category!} />
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-xs text-white">
          {(category?.name || subscription.name).charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

export const HomeSubscriptionTracking = ({
  subscriptions,
  onSubscriptionPress,
  onSeeAll,
  loading = false,
  error,
  retry,
}: HomeSubscriptionTrackingProps) => {
  if (!loading && !error && subscriptions.length === 0) return null;

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
            Subscription Tracking
          </Text>
        </View>

        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="See all subscriptions"
          onPress={onSeeAll}
          className="min-h-11 min-w-11 items-end justify-center"
        >
          <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray underline">
            See all
          </Text>
        </ScalePressable>
      </View>

      {loading ? (
        <LoadingPulse
          accessibilityRole="progressbar"
          accessibilityLabel="Loading subscriptions"
          className="flex-row gap-2 overflow-hidden"
        >
          {[0, 1].map((item) => (
            <View
              key={item}
              className="h-[54px] w-[186px] rounded-lg bg-inputField"
            />
          ))}
        </LoadingPulse>
      ) : (
        <>
          {!!error && (
            <InlineRetry
              message="Could not refresh subscriptions."
              onRetry={retry}
            />
          )}

          {subscriptions.length > 0 && (
            <ScrollView
              horizontal
              directionalLockEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 3 }}
            >
              {subscriptions.map((subscription) => (
                <ScalePressable
                  key={subscription.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${subscription.name}, next payment date: ${subscription.nextPaymentDate}`}
                  onPress={() => onSubscriptionPress(subscription)}
                  wrapperStyle={{ width: 186 }}
                  className="min-h-[54px] flex-row items-center gap-2 rounded-lg border bg-white p-[11px]"
                  style={{ borderColor: "#F0F0F0" }}
                >
                  <SubscriptionLogo subscription={subscription} />

                  <View className="min-w-0 flex-1 gap-1">
                    <Text
                      numberOfLines={1}
                      className="font-PlusJakartaSans-medium-500 text-xs leading-[15px] text-primaryBlack"
                      style={{ includeFontPadding: false }}
                    >
                      {subscription.name}
                    </Text>

                    <Text
                      numberOfLines={1}
                      className="font-PlusJakartaSans-Regular text-[8px] leading-[10px]"
                      style={{
                        color: "#888888",
                        includeFontPadding: false,
                      }}
                    >
                      Next Payment Date: {subscription.nextPaymentDate}
                    </Text>
                  </View>
                </ScalePressable>
              ))}
            </ScrollView>
          )}
        </>
      )}
    </View>
  );
};
