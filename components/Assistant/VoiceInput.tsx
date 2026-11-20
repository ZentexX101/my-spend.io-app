import { Component, lazy, Suspense, type ReactNode } from "react";
import { Text, View } from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";
// Native module is loaded only when mic is opened, keeping text chat usable in an older dev binary.
const Recorder = lazy(() => import("./VoiceRecorder"));
class AudioBoundary extends Component<
  { children: ReactNode; onCancel: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <View className="gap-2 p-3">
        <Text className="text-xs">
          Audio is unavailable in this build. Rebuild the development client
          with expo-audio; text input is still available.
        </Text>
        <ScalePressable
          onPress={this.props.onCancel}
          className="min-h-11 justify-center"
        >
          <Text className="text-primaryGreen">Use text</Text>
        </ScalePressable>
      </View>
    ) : (
      this.props.children
    );
  }
}
export default function VoiceInput(props: {
  guard: () => void;
  onCancel: () => void;
  onTranscribed: (text: string) => void;
}) {
  return (
    <AudioBoundary onCancel={props.onCancel}>
      <Suspense fallback={<View className="h-20 rounded bg-inputField" />}>
        <Recorder {...props} />
      </Suspense>
    </AudioBoundary>
  );
}
