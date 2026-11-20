// A bounded multiline composer; the screen alone owns keyboard positioning.
import PlusIcon from "@/assets/icons/ai/plus.svg";
import MicIcon from "@/assets/icons/ai/mic.svg";
import SendIcon from "@/assets/icons/ai/send.svg";
import AttachIcon from "@/assets/icons/ai/attach.svg";
import VoiceInput from "@/components/Assistant/VoiceInput";
import type { AiImage } from "@/utils/assistantData";
import { Image } from "expo-image";
import ScalePressable from "@/components/ui/ScalePressable";
import { memo, useState } from "react";
import { Text, TextInput, View } from "react-native";

export default memo(function AssistantComposer({
  value,
  onChange,
  onSend,
  onAttach,
  onVoice,
  attachment,
  onRemoveImage,
  voice,
  onCancelVoice,
  onTranscribed,
  guard,
  disabled = false,
}: {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  onAttach: () => void;
  onVoice: () => void;
  attachment?: AiImage;
  onRemoveImage: () => void;
  voice: boolean;
  onCancelVoice: () => void;
  onTranscribed: (text: string) => void;
  guard: () => void;
  disabled?: boolean;
}) {
  const [height, setHeight] = useState(42);
  const [menuOpen, setMenuOpen] = useState(false);
  const canSend = !disabled && (!!value.trim() || !!attachment);
  return (
    <View className="mx-5 mb-8 rounded-lg bg-subtleSurface p-1.5">
      {menuOpen && (
        <View className="absolute bottom-full left-0 z-10 mb-2 rounded-lg border border-inputFieldBorder bg-white p-2">
          <ScalePressable
            accessibilityRole="button"
            onPress={() => {
              setMenuOpen(false);
              onAttach();
            }}
            disabled={disabled}
            className="min-h-11 flex-row items-center gap-2 px-2"
          >
            <AttachIcon color="#545454" />
            <Text className="text-xs text-primaryBlack">Upload an image</Text>
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            onPress={() => setMenuOpen(false)}
            className="min-h-11 justify-center px-2"
          >
            <Text className="text-xs text-primaryGray">Cancel</Text>
          </ScalePressable>
        </View>
      )}
      <View className="rounded-lg border border-inputFieldBorder bg-white px-1.5">
        {attachment && (
          <View className="flex-row items-center gap-2 pt-2">
            <Image
              source={{ uri: attachment.uri }}
              style={{ width: 56, height: 56, borderRadius: 4 }}
              contentFit="cover"
              accessibilityLabel="Selected image preview"
            />
            <Text
              numberOfLines={2}
              className="flex-1 text-[10px] text-primaryGray"
            >
              {attachment.name}
            </Text>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Remove selected image"
              onPress={onRemoveImage}
              disabled={disabled}
              className="h-11 w-11 items-center justify-center"
            >
              <Text className="text-xl text-primaryGray">×</Text>
            </ScalePressable>
          </View>
        )}
        {voice ? (
          <VoiceInput
            onCancel={onCancelVoice}
            onTranscribed={onTranscribed}
            guard={guard}
          />
        ) : (
          <>
            <TextInput
              accessibilityLabel="Message Assistant"
              editable={!disabled}
              value={value}
              onChangeText={onChange}
              multiline
              placeholder="Ask me about your expenses..."
              placeholderTextColor="#545454"
              maxLength={4000}
              onContentSizeChange={(event) =>
                setHeight(
                  Math.min(
                    120,
                    Math.max(42, event.nativeEvent.contentSize.height),
                  ),
                )
              }
              style={{ height, maxHeight: 120, textAlignVertical: "top" }}
              scrollEnabled={height >= 120}
              className="py-2 font-PlusJakartaSans-Regular text-[13px] text-primaryBlack"
            />
            <View className="flex-row items-center justify-between">
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Attachment options"
                accessibilityState={{ expanded: menuOpen }}
                disabled={disabled}
                onPress={() => setMenuOpen(!menuOpen)}
                className="h-11 w-11 items-center justify-center"
              >
                {({ pressed }) => (
                  <PlusIcon color={pressed ? "#00A46B" : "#545454"} />
                )}
              </ScalePressable>
              <View className="flex-row items-center">
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Voice input"
                  disabled={disabled}
                  onPress={onVoice}
                  className="h-11 w-11 items-center justify-center"
                >
                  {({ pressed }) => (
                    <MicIcon color={pressed ? "#00A46B" : "#545454"} />
                  )}
                </ScalePressable>
                <View className="h-5 w-px bg-inputFieldBorder" />
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                  accessibilityState={{ disabled: !canSend }}
                  disabled={!canSend}
                  onPress={onSend}
                  className="h-11 w-11 items-center justify-center"
                >
                  <SendIcon color={canSend ? "#00A46B" : "#545454"} />
                </ScalePressable>
              </View>
            </View>
          </>
        )}
      </View>
    </View>
  );
});
