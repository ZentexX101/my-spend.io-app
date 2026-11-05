// Provides consistent press-scale feedback without changing button colours.
import type {
  PressableProps,
  StyleProp,
  ViewStyle,
  ViewProps,
} from "react-native";
import { Pressable } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

interface ScalePressableProps extends PressableProps {
  className?: string;
  wrapperStyle?: StyleProp<ViewStyle>;
  onWrapperLayout?: ViewProps["onLayout"];
}

export default function ScalePressable({
  wrapperStyle,
  onWrapperLayout,
  disabled,
  onPressIn,
  onPressOut,
  ...props
}: ScalePressableProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animate = (pressed: boolean) => {
    scale.value = withTiming(pressed ? 0.95 : 1, {
      duration: pressed ? 80 : 140,
      easing: Easing.out(Easing.quad),
      reduceMotion: ReduceMotion.System,
    });
  };

  return (
    <Animated.View
      style={[wrapperStyle, animatedStyle]}
      onLayout={onWrapperLayout}
    >
      <Pressable
        {...props}
        disabled={disabled}
        onPressIn={(event) => {
          if (!disabled) animate(true);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          animate(false);
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}
