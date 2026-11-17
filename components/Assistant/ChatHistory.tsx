// A lightweight modal drawer over local preview history, with isolated rename/delete.
import NewIcon from "@/assets/icons/ai/new-chat.svg";
import MoreIcon from "@/assets/icons/ai/more.svg";
import RenameIcon from "@/assets/icons/ai/rename.svg";
import DeleteIcon from "@/assets/icons/ai/delete.svg";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import type { PreviewChat } from "@/utils/assistantPreview";
import { FlashList } from "@shopify/flash-list";
import { useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, {
  SlideInLeft,
  useAnimatedScrollHandler,
  useSharedValue,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
const AnimatedHistoryList = Animated.createAnimatedComponent(
  FlashList<PreviewChat>,
);

export default function ChatHistory({
  chats,
  activeId,
  onClose,
  onSelect,
  onNew,
  onRename,
  onDelete,
}: {
  chats: PreviewChat[];
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const { showAlert } = useAlertDialog();
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const scrollOffset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollOffset.value = event.contentOffset.y;
  });
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
    >
      <View className="flex-1">
        <Pressable
          onPress={close}
          accessibilityLabel="Close chat history"
          className="absolute inset-0 bg-black/20"
        />
        <Animated.View
          entering={reduced ? undefined : SlideInLeft.duration(220)}
          accessibilityViewIsModal
          style={{
            // Figma uses a 200px drawer on a 360px viewport.
            width: Math.min(300, width * (200 / 360)),
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
          }}
          className="flex-1 rounded-r-xl border border-inputFieldBorder bg-subtleSurface"
        >
          <KeyboardAvoidingView behavior="padding" className="flex-1 p-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-primaryGray">Preview history</Text>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Close history"
                onPress={close}
                className="h-11 w-11 items-center justify-center"
              >
                <Text className="text-xl text-primaryGray">×</Text>
              </ScalePressable>
            </View>
            <ScalePressable
              accessibilityRole="button"
              onPress={() => {
                onNew();
                close();
              }}
              className="mb-6 min-h-12 flex-row items-center gap-3 rounded bg-white px-3"
            >
              <NewIcon color="#212121" />
              <Text className="font-PlusJakartaSans-Regular text-sm text-primaryBlack">
                New chat
              </Text>
            </ScalePressable>
            <Text className="mb-3 font-PlusJakartaSans-Regular text-xs text-primaryGray">
              Recent Activity
            </Text>
            <View
              className="flex-1"
              onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
            >
              <AnimatedHistoryList
                data={chats}
                onScroll={onScroll}
                scrollEventThrottle={16}
                onContentSizeChange={(_width, height) => setContent(height)}
                keyExtractor={(chat) => chat.id}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <View className="border-b border-inputFieldBorder bg-white p-2">
                    <View className="flex-row items-center">
                      <ScalePressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: activeId === item.id }}
                        onPress={() => {
                          onSelect(item.id);
                          close();
                        }}
                        wrapperStyle={{ flex: 1 }}
                        className="min-h-11 justify-center"
                      >
                        <Text
                          numberOfLines={2}
                          className={`font-PlusJakartaSans-Regular text-xs ${activeId === item.id ? "text-primaryGreen" : "text-primaryBlack"}`}
                        >
                          {item.name}
                        </Text>
                      </ScalePressable>
                      <ScalePressable
                        accessibilityRole="button"
                        accessibilityLabel={`Actions for ${item.name}`}
                        onPress={() =>
                          setMenu(menu === item.id ? null : item.id)
                        }
                        className="h-11 w-11 items-center justify-center"
                      >
                        <MoreIcon color="#545454" />
                      </ScalePressable>
                    </View>
                    {menu === item.id && (
                      <View className="rounded border border-inputFieldBorder bg-white">
                        <ScalePressable
                          accessibilityRole="button"
                          onPress={() => {
                            setEditing(item.id);
                            setName(item.name);
                            setError("");
                            setMenu(null);
                          }}
                          className="min-h-11 flex-row items-center gap-2 px-2"
                        >
                          <RenameIcon color="#545454" />
                          <Text className="text-xs text-primaryBlack">
                            Rename
                          </Text>
                        </ScalePressable>
                        <ScalePressable
                          accessibilityRole="button"
                          onPress={() => {
                            setMenu(null);
                            showAlert({
                              title: "Delete chat?",
                              message: `Delete “${item.name}” from local preview history? Financial records will not change.`,
                              type: "warning",
                              showCancel: true,
                              confirmText: "Delete",
                              onConfirm: () => onDelete(item.id),
                            });
                          }}
                          className="min-h-11 flex-row items-center gap-2 px-2"
                        >
                          <DeleteIcon color="#DC4540" />
                          <Text className="text-xs text-destructive">
                            Delete
                          </Text>
                        </ScalePressable>
                      </View>
                    )}
                    {editing === item.id && (
                      <View className="gap-2 py-2">
                        <TextInput
                          autoFocus
                          accessibilityLabel="Chat name"
                          value={name}
                          maxLength={100}
                          onChangeText={(text) => {
                            setName(text);
                            setError("");
                          }}
                          className="min-h-11 rounded border border-inputFieldBorder bg-inputField px-2 text-sm text-primaryBlack"
                        />
                        {!!error && (
                          <Text
                            accessibilityLiveRegion="polite"
                            className="text-xs text-validationError"
                          >
                            {error}
                          </Text>
                        )}
                        <CommonButton
                          size="compact"
                          buttonText="Save name"
                          onPressFunc={() => {
                            if (!name.trim()) {
                              setError("Enter a chat name.");
                              return;
                            }
                            onRename(item.id, name);
                            setEditing(null);
                            Keyboard.dismiss();
                          }}
                        />
                        <CommonButton
                          size="compact"
                          variant="secondary"
                          buttonText="Cancel"
                          onPressFunc={() => {
                            setEditing(null);
                            Keyboard.dismiss();
                          }}
                        />
                      </View>
                    )}
                  </View>
                )}
              />
              <ScrollIndicator
                contentHeight={content}
                viewportHeight={viewport}
                scrollOffset={0}
                animatedScrollOffset={scrollOffset}
                thumbHeight={40}
                measuredTrackHeight={Math.max(0, viewport - 8)}
              />
            </View>
            <Text className="mt-3 text-[10px] text-primaryGray">
              Local only · resets when this screen closes
            </Text>
          </KeyboardAvoidingView>
        </Animated.View>
      </View>
    </Modal>
  );
}
