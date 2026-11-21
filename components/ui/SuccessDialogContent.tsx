// Renders animated success content inside the existing global alert modal.
import successAnimation from "@/assets/animations/success-check.json";
import CommonButton from "@/components/CommonButton";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import LottieView from "lottie-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AccessibilityInfo,
  Pressable,
  Text,
  View,
} from "react-native";

const ICON_SIZE = 64;

// Measured visible artwork bounds in the current 512×512 animation.
const ARTWORK_SIZE = 136;
const PLAYER_SIZE = (ICON_SIZE * successAnimation.w) / ARTWORK_SIZE;

interface SuccessDialogContentProps {
  warning?: boolean;
  reserveSecondary?: boolean;
  secondaryText?: string;
  onSecondary?: () => void;
  title: string;
  message: string;
  confirmText: string;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function SuccessDialogContent({
  warning = false,
  reserveSecondary = false,
  secondaryText,
  onSecondary,
  title,
  message,
  confirmText,
  loading,
  onClose,
  onConfirm,
}: SuccessDialogContentProps) {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const [animationFinished, setAnimationFinished] = useState(false);
  const [animationFailed, setAnimationFailed] = useState(false);
  const animationRef = useRef<LottieView>(null);
  const hasStartedRef = useRef(false);

  const handleAnimationLoaded = () => {
    const animation = animationRef.current;

    if (
      !animation ||
      reduceMotion !== false ||
      animationFinished ||
      hasStartedRef.current
    ) {
      return;
    }

    hasStartedRef.current = true;
    animation.play(successAnimation.ip, successAnimation.op - 1);
  };

  useEffect(() => {
    let isMounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isMounted) setReduceMotion(enabled);
      })
      .catch(() => {
        // Prefer static artwork when the accessibility preference is unavailable.
        if (isMounted) setReduceMotion(true);
      });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    if (reduceMotion) {
      animationRef.current?.pause();
      setAnimationFinished(true);
    }
  }, [reduceMotion]);

  return (
    <View className="min-h-[364px] pb-6">
      <View className="h-14 flex-row items-center justify-end px-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close success message"
          disabled={loading}
          className="h-11 w-11 items-center justify-center"
          onPress={onClose}
        >
          <Text className="text-primaryBlack">
            <MaterialIcons name="close" size={24} />
          </Text>
        </Pressable>
      </View>

      <View className="items-center px-5 pt-8">
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          className="h-16 w-16 items-center justify-center overflow-hidden"
        >
          {warning ? (
            <MaterialIcons name="warning-amber" size={56} color="#B7791F" />
          ) : animationFailed ? (
            <Text className="text-primaryGreen">
              <MaterialIcons name="check-circle-outline" size={56} />
            </Text>
          ) : reduceMotion !== null ? (
            <LottieView
              ref={animationRef}
              source={successAnimation}
              style={{
                width: PLAYER_SIZE,
                height: PLAYER_SIZE,
              }}
              resizeMode="contain"
              autoPlay={false}
              loop={false}
              speed={2}
              progress={reduceMotion || animationFinished ? 1 : undefined}
              onAnimationLoaded={handleAnimationLoaded}
              onAnimationFinish={(isCancelled) => {
                if (!isCancelled) setAnimationFinished(true);
              }}
              onAnimationFailure={() => setAnimationFailed(true)}
            />
          ) : null}
        </View>

        <Text
          accessibilityRole="header"
          numberOfLines={reserveSecondary ? 2 : undefined}
          style={reserveSecondary ? { height: 56 } : undefined}
          className="mt-10 text-center font-PlusJakartaSans-medium-500 text-xl leading-7 text-primaryBlack"
        >
          {title}
        </Text>

        {!!message && (
          <Text
            numberOfLines={reserveSecondary ? 4 : undefined}
            style={reserveSecondary ? { height: 64 } : undefined}
            className="mt-1 text-center font-PlusJakartaSans-Regular text-[10px] leading-4 text-primaryGray"
          >
            {message}
          </Text>
        )}

        <View className={`w-full max-w-[200px] ${message ? "mt-7" : "mt-12"}`}>
          <CommonButton
            size="compact"
            buttonText={confirmText}
            condition={loading}
            leadingIcon={
              loading ? (
                <ActivityIndicator size="small" color="white" />
              ) : undefined
            }
            onPressFunc={onConfirm}
          />
          {reserveSecondary && (
            <View className="mt-2 h-11">
              {secondaryText && (
                <CommonButton
                  size="compact"
                  variant="secondary"
                  condition={loading}
                  buttonText={secondaryText}
                  onPressFunc={onSecondary || onClose}
                />
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
