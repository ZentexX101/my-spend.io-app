import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
// Horizontal upcoming renewals; data and ordering belong to the caller.
import EducationIcon from "@/assets/icons/home/subscription-coursera.svg";
import DigitalIcon from "@/assets/icons/home/subscription-figma.svg";
import FinanceIcon from "@/assets/icons/transactions/subscription-category-finance.svg";
import GamingIcon from "@/assets/icons/transactions/subscription-category-gaming.svg";
import ProductivityIcon from "@/assets/icons/transactions/subscription-category-productivity.svg";
import FitnessIcon from "@/assets/icons/transactions/product-category-fitness.svg";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import InlineRetry from "@/components/ui/InlineRetry";
import LoadingPulse from "@/components/ui/LoadingPulse";
import ScalePressable from "@/components/ui/ScalePressable";
import HomeSectionHeader from "./HomeSectionHeader";
import type { HomeSubscription } from "@/types/Home";
import { Image } from "expo-image";
import { useState } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";

const CARD_WIDTH = 260;
// Background size for every logo type; standalone icons/images use ICON_SIZE.
const ICON_FRAME_SIZE = 44;
const ICON_SIZE = 30;
const COMPLETE_ARTWORK_SIZE = 32;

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
      className={`shrink-0 items-center justify-center overflow-hidden rounded-[6px] ${
        completeArtwork
          ? "bg-transparent"
          : hasImage || !artwork
            ? "bg-inputField"
            : artwork.background
      }`}
      style={{
        width: ICON_FRAME_SIZE,
        height: ICON_FRAME_SIZE,
        // Do not overwrite NativeWind's category surface with an undefined inline color.
        ...(isInitial ? { backgroundColor: initialBackground } : {}),
      }}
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
          style={{ width: ICON_SIZE, height: ICON_SIZE }}
        />
      ) : Icon ? (
        <View
          style={{
            width: size,
            height: size,
            transform: [{ scale: ICON_SIZE / size }],
          }}
        >
          <Icon />
        </View>
      ) : completeArtwork ? (
        // These assets include the background, so scale the whole badge to the frame.
        <View
          style={{
            width: COMPLETE_ARTWORK_SIZE,
            height: COMPLETE_ARTWORK_SIZE,
            transform: [{ scale: ICON_FRAME_SIZE / COMPLETE_ARTWORK_SIZE }],
          }}
        >
          <ExpenseCategoryIcon
            size={COMPLETE_ARTWORK_SIZE}
            category={{ id: category!.id, name: category!.name, iconKey: key }}
          />
        </View>
      ) : (
        <Text className="font-PlusJakartaSans-medium-500 text-[14px] leading-[20px] text-white">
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
  const { width } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  // Fit one readable card on narrow phones while retaining horizontal previews.
  const cardWidth = Math.min(
    CARD_WIDTH,
    measuredWidth || Math.max(1, width - 40),
  );
  if (!loading && !error && subscriptions.length === 0) return null;

  return (
    <View
      className="gap-2"
      onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}
    >
      <HomeSectionHeader
        title="Subscription Tracking"
        seeAllAccessibilityLabel="See all subscriptions"
        onSeeAll={onSeeAll}
      />

      {loading ? (
        <LoadingPulse
          accessibilityRole="progressbar"
          accessibilityLabel="Loading subscriptions"
          className="flex-row gap-2 overflow-hidden"
        >
          {[0, 1].map((item) => (
            <View
              key={item}
              className="h-[88px] rounded-lg bg-inputField"
              style={{ width: cardWidth }}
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
                  wrapperStyle={{ width: cardWidth }}
                  className="min-h-[88px] flex-row items-center gap-[10px] rounded-lg border bg-white p-[12px]"
                  style={{ borderColor: "#F0F0F0" }}
                >
                  <SubscriptionLogo subscription={subscription} />

                  <View className="min-w-0 flex-1 gap-1">
                    <Text
                      numberOfLines={2}
                      className="font-PlusJakartaSans-medium-500 text-[14px] leading-[20px] text-primaryBlack"
                      style={{ includeFontPadding: false }}
                    >
                      {subscription.name}
                    </Text>

                    <Text
                      className="font-PlusJakartaSans-Regular text-[12px] leading-[18px]"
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
