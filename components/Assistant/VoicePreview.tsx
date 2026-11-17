// Honest visual-only voice state; no microphone, recorder, transcript or network session.
import Waveform from "@/assets/icons/ai/voice-waveform.svg";
import ScalePressable from "@/components/ui/ScalePressable";
import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
export default function VoicePreview({
  onCancel,
  onSend,
}: {
  onCancel: () => void;
  onSend: () => void;
}) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  useEffect(() => {
    if (!reduced)
      opacity.value = withRepeat(withTiming(0.5, { duration: 600 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  return (
    <View className="gap-2">
      <Text className="text-[10px] text-primaryGray">
        Voice design preview · microphone off
      </Text>
      <View className="flex-row items-center justify-between">
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Cancel voice preview"
          onPress={onCancel}
          className="h-11 w-11 items-center justify-center"
        >
          <Text className="text-xl text-primaryGray">×</Text>
        </ScalePressable>
        <Animated.View
          style={style}
          className="flex-1 items-center overflow-hidden"
        >
          <Waveform />
        </Animated.View>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Voice send information"
          onPress={onSend}
          className="h-11 w-11 items-center justify-center"
        >
          <Text className="text-xl text-primaryGreen">↑</Text>
        </ScalePressable>
      </View>
    </View>
  );
}
