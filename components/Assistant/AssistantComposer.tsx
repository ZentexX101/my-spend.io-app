// A bounded multiline composer; the screen alone owns keyboard positioning.
import PlusIcon from "@/assets/icons/ai/plus.svg";
import MicIcon from "@/assets/icons/ai/mic.svg";
import SendIcon from "@/assets/icons/ai/send.svg";
import ScalePressable from "@/components/ui/ScalePressable";
import { memo, useState } from "react";
import { TextInput, View } from "react-native";

export default memo(function AssistantComposer({ value, onChange, onSend, onAttach, onVoice }: {
  value: string; onChange: (text: string) => void; onSend: () => void; onAttach: () => void; onVoice: () => void;
}) {
  const [height, setHeight] = useState(42);
  const canSend = !!value.trim();
  return <View className="mx-5 mb-8 rounded-lg bg-subtleSurface p-1.5">
    <View className="rounded-lg border border-inputFieldBorder bg-white px-1.5">
      <TextInput accessibilityLabel="Message Assistant" value={value} onChangeText={onChange} multiline placeholder="Ask me about your expenses..." placeholderTextColor="#545454" maxLength={4000}
        onContentSizeChange={(event) => setHeight(Math.min(120, Math.max(42, event.nativeEvent.contentSize.height)))}
        style={{ height, maxHeight: 120, textAlignVertical: "top" }} scrollEnabled={height >= 120}
        className="py-2 font-PlusJakartaSans-Regular text-[13px] text-primaryBlack" />
      <View className="flex-row items-center justify-between">
        <ScalePressable accessibilityRole="button" accessibilityLabel="Attach image" onPress={onAttach} className="h-11 w-11 items-center justify-center">{({ pressed }) => <PlusIcon color={pressed ? "#00A46B" : "#545454"} />}</ScalePressable>
        <View className="flex-row items-center">
          <ScalePressable accessibilityRole="button" accessibilityLabel="Voice input" onPress={onVoice} className="h-11 w-11 items-center justify-center">{({ pressed }) => <MicIcon color={pressed ? "#00A46B" : "#545454"} />}</ScalePressable>
          <View className="h-5 w-px bg-inputFieldBorder" />
          <ScalePressable accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={onSend} className="h-11 w-11 items-center justify-center"><SendIcon color={canSend ? "#00A46B" : "#545454"} /></ScalePressable>
        </View>
      </View>
    </View>
  </View>;
});
