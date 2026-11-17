// Local Assistant design workspace. No agent request or financial write occurs here.
import Logo from "@/assets/icons/ai/logo.svg";
import MenuIcon from "@/assets/icons/ai/menu.svg";
import ResetIcon from "@/assets/icons/ai/reset.svg";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import AssistantComposer from "@/components/Assistant/AssistantComposer";
import ChatHistory from "@/components/Assistant/ChatHistory";
import AssistantMessageView from "@/components/Assistant/AssistantMessageView";
import RecordPreviewModal from "@/components/Assistant/RecordPreviewModal";
import PreviewExamples from "@/components/Assistant/PreviewExamples";
import {
  chatReducer,
  initialChatState,
  createPreviewChat,
  previewId,
  exampleMessage,
  type AssistantMessage,
  type PreviewRecord,
  type RecordMode,
} from "@/utils/assistantPreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useIsFocused } from "@react-navigation/native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { AppState, Keyboard, StyleSheet, Text, View } from "react-native";
import {
  KeyboardStickyView,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const LIST_POSITION = { disabled: true };
const AnimatedMessages = Animated.createAnimatedComponent(
  FlashList<AssistantMessage>,
);

export default function AssistantScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
    }, []),
  );
  const navigate = useCallback((action: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    Keyboard.dismiss();
    action();
  }, []);
  const insets = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const [ready, setReady] = useState(false);
  const [state, dispatch] = useReducer(
    chatReducer,
    undefined,
    initialChatState,
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [recordModal, setRecordModal] = useState<{
    messageId: string;
    selectedId: string;
    records: PreviewRecord[];
    edit: boolean;
  } | null>(null);
  const [voice, setVoice] = useState(false);
  const pickingImage = useRef(false);
  const mounted = useRef(true);
  const chat = state.chats.find((item) => item.id === state.activeId)!;
  const { draft, messages } = chat;
  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener("change", (status) => {
      if (status !== "active") setVoice(false);
    });
    return () => {
      mounted.current = false;
      listener.remove();
    };
  }, []);
  useEffect(() => {
    setVoice(false);
  }, [chat.id, focused]);
  const setDraft = useCallback(
    (value: string) => dispatch({ type: "draft", value }),
    [],
  );
  const list = useRef<FlashListRef<AssistantMessage>>(null);
  const nearBottom = useRef(true);
  const scrollOffset = useSharedValue(0);
  const nearBottomUI = useSharedValue(true);
  const [contentHeight, setContentHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [showLatest, setShowLatest] = useState(false);
  const updateNearBottom = useCallback((value: boolean) => {
    nearBottom.current = value;
    setShowLatest(!value);
  }, []);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollOffset.value = event.contentOffset.y;
    const next =
      event.contentSize.height -
        event.layoutMeasurement.height -
        event.contentOffset.y <
      80;
    if (next !== nearBottomUI.value) {
      nearBottomUI.value = next;
      runOnJS(updateNearBottom)(next);
    }
  });
  const sending = useRef(false);
  useEffect(() => {
    sending.current = false;
  }, [chat.id, messages.length]);
  const { height } = useReanimatedKeyboardAnimation();
  const continuePreview = useCallback(
    (id: string, mode: RecordMode) =>
      dispatch({ type: "update-message", id, patch: { kind: "result", mode } }),
    [],
  );
  const openRecord = useCallback(
    (id: string, record: PreviewRecord, edit: boolean) => {
      const message = messages.find((item) => item.id === id);
      if (message?.records?.length)
        setRecordModal({
          messageId: id,
          selectedId: record.id,
          records: message.records,
          edit,
        });
    },
    [messages],
  );
  const chooseCategory = useCallback(
    (id: string, category: string) =>
      dispatch({
        type: "update-message",
        id,
        patch: {
          records: [
            {
              id: "category-preview",
              name: "Category selection",
              amount: 0,
              category,
            },
          ],
        },
      }),
    [],
  );
  const previewFeedback = useCallback(
    (id: string) =>
      dispatch({
        type: "update-message",
        id,
        patch: {
          kind: undefined,
          text: "Preview dismissed. Retry/agent requests will become available after API integration; no request was made.",
        },
      }),
    [],
  );
  const viewAllExpenses = useCallback(
    () => navigate(() => router.navigate("/expense")),
    [router, navigate],
  );
  const renderMessage = useCallback(
    ({ item }: { item: AssistantMessage }) => (
      <AssistantMessageView
        message={item}
        onContinue={continuePreview}
        onRecord={openRecord}
        onChoose={chooseCategory}
        onFeedback={previewFeedback}
        onViewAll={viewAllExpenses}
      />
    ),
    [
      continuePreview,
      openRecord,
      chooseCategory,
      previewFeedback,
      viewAllExpenses,
    ],
  );
  const pickImage = async () => {
    if (pickingImage.current) return;
    pickingImage.current = true;
    const chatId = chat.id;
    Keyboard.dismiss();
    try {
      // SDK55 image-only system picker needs no broad media-library permission.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        quality: 0.8,
      });
      if (mounted.current && !result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        dispatch({
          type: "attachment",
          chatId,
          value: { uri: asset.uri, name: asset.fileName || "Selected image" },
        });
      }
    } catch {
      if (mounted.current)
        showInfo(
          "Unable to open the image picker. Check photo access in system settings and try again.",
          "Image selection",
        );
    } finally {
      pickingImage.current = false;
    }
  };
  // Insets + footer stay in normal flow; only composer tracks the native keyboard.
  const keyboardSpace = useAnimatedStyle(() => ({
    height: Math.max(0, -height.value - (72 + insets.bottom)),
  }));
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const newChat = () => {
    dispatch({ type: "new", chat: createPreviewChat() });
    nearBottom.current = true;
  };
  const send = useCallback(() => {
    const text = draft.trim();
    if ((!text && !chat.attachment) || sending.current) return;
    sending.current = true;
    const time = Date.now();
    dispatch({
      type: "append",
      messages: [
        {
          id: previewId(),
          role: "user",
          text: text || "Local image attachment",
          time,
          image: chat.attachment,
        },
        {
          id: previewId(),
          role: "assistant",
          text: "Preview only: AI responses will be available after API integration. Your message has not been sent to a server.",
          time,
        },
      ],
    });
    nearBottom.current = true;
  }, [draft, chat.attachment]);
  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {focused && <StatusBar style="dark" />}
      <View className="min-h-14 flex-row items-center justify-between px-2">
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Chat history"
          onPress={() => setHistoryOpen(true)}
          className="h-11 w-11 items-center justify-center"
        >
          {({ pressed }) => (
            <MenuIcon color={pressed ? "#00A46B" : "#545454"} />
          )}
        </ScalePressable>
        <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">
          Local design preview
        </Text>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="New chat"
          onPress={newChat}
          className="h-11 w-11 items-center justify-center"
        >
          {({ pressed }) => (
            <ResetIcon color={pressed ? "#00A46B" : "#545454"} />
          )}
        </ScalePressable>
      </View>
      <View
        className="flex-1"
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
      >
        <AnimatedMessages
          key={chat.id}
          ref={list}
          data={messages}
          keyExtractor={(item) => item.id}
          maintainVisibleContentPosition={LIST_POSITION}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20 }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(_width, measuredHeight) => {
            setContentHeight(measuredHeight);
            if (nearBottom.current)
              list.current?.scrollToEnd({ animated: true });
          }}
          ListHeaderComponent={
            <View className="mb-6 gap-8">
              <View className="items-center gap-3">
                <View className="p-2">
                  <Logo />
                </View>
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">
                  {new Date().toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </Text>
                <Text className="max-w-[260px] text-center font-PlusJakartaSans-SemiBold text-xl text-primaryBlack">
                  Welcome! Your Smart Finance Assistant
                </Text>
                <Text className="max-w-[284px] text-center font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">
                  Just tell me what you spent or earned, I’ll handle the rest.
                </Text>
              </View>
              <View className="gap-3">
                <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
                  My Spend AI
                </Text>
                <Text className="max-w-[240px] font-PlusJakartaSans-Regular text-xs leading-5 text-primaryBlack">
                  Hi 👋 I’m here to make money tracking simple. What do you want
                  to do?
                </Text>
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: !!chat.preferenceSelected }}
                  onPress={() => {
                    if (chat.preferenceSelected || sending.current) return;
                    sending.current = true;
                    dispatch({ type: "preference" });
                    dispatch({
                      type: "append",
                      preserveDraft: true,
                      messages: [
                        {
                          id: previewId(),
                          role: "user",
                          text: "Smart Expense Tracking",
                          time: Date.now(),
                        },
                        {
                          id: previewId(),
                          role: "assistant",
                          text: "How can I help you with expense tracking today? In this local preview, you can try the design examples or compose a message. No AI service is connected yet.",
                          time: Date.now(),
                        },
                      ],
                    });
                  }}
                  className={`self-start rounded border px-3 py-2 ${chat.preferenceSelected ? "border-primaryGreen bg-lightPrimaryGreen" : "border-inputFieldBorder bg-white"}`}
                >
                  <Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                    Smart Expense Tracking
                  </Text>
                </ScalePressable>
              </View>
              <ScalePressable
                accessibilityRole="button"
                onPress={() => setExamplesOpen(true)}
                className="min-h-11 justify-center self-start"
              >
                <Text className="font-PlusJakartaSans-Regular text-xs text-primaryGreen">
                  Preview examples · no API
                </Text>
              </ScalePressable>
            </View>
          }
          renderItem={renderMessage}
        />
        <ScrollIndicator
          contentHeight={contentHeight}
          viewportHeight={viewportHeight}
          scrollOffset={0}
          animatedScrollOffset={scrollOffset}
          thumbHeight={40}
          trackStyle={{ right: 4 }}
          measuredTrackHeight={Math.max(0, viewportHeight - 8)}
        />
        {showLatest && (
          <View className="absolute bottom-2 right-4">
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Jump to latest message"
              onPress={() => {
                nearBottom.current = true;
                list.current?.scrollToEnd({ animated: true });
              }}
              className="min-h-11 justify-center rounded-lg border border-inputFieldBorder bg-white px-3"
            >
              <Text className="text-xs text-primaryGreen">Latest ↓</Text>
            </ScalePressable>
          </View>
        )}
        {!ready && (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Preparing Assistant"
            style={StyleSheet.absoluteFillObject}
            className="gap-5 bg-white p-5"
          >
            <View className="mt-8 h-16 w-16 self-center rounded-xl bg-inputField" />
            <View className="h-10 w-3/4 self-center rounded bg-inputField" />
            <View className="mt-8 h-24 rounded bg-inputField" />
          </View>
        )}
      </View>
      <Animated.View style={keyboardSpace} />
      <KeyboardStickyView offset={{ closed: 0, opened: 72 + insets.bottom }}>
        <AssistantComposer
          key={chat.id}
          value={draft}
          onChange={setDraft}
          onSend={send}
          onAttach={pickImage}
          attachment={chat.attachment}
          onRemoveImage={() =>
            dispatch({ type: "attachment", chatId: chat.id })
          }
          voice={voice && focused}
          onVoice={() => {
            Keyboard.dismiss();
            setVoice(true);
          }}
          onCancelVoice={() => setVoice(false)}
          onVoiceSend={() =>
            showInfo(
              "This is a visual preview. Microphone recording and transcription are not connected; no audio was captured.",
              "Voice preview",
            )
          }
        />
      </KeyboardStickyView>
      <HomeBottomNavigation
        activeTab="assistant"
        onHome={() => navigate(() => router.dismissTo("/(tabs)/home"))}
        onAssistant={() => {}}
        onAddExpense={() => navigate(() => router.push("/add-transaction"))}
      />
      {historyOpen && (
        <ChatHistory
          chats={state.chats}
          activeId={state.activeId}
          onClose={() => setHistoryOpen(false)}
          onNew={newChat}
          onSelect={(id) => {
            nearBottom.current = true;
            dispatch({ type: "select", id });
          }}
          onRename={(id, name) => dispatch({ type: "rename", id, name })}
          onDelete={(id) =>
            dispatch({ type: "delete", id, fallback: createPreviewChat() })
          }
        />
      )}
      {examplesOpen && (
        <PreviewExamples
          onClose={() => setExamplesOpen(false)}
          onSelect={(kind) => {
            nearBottom.current = true;
            dispatch({
              type: "append",
              messages: [exampleMessage(kind)],
              preserveDraft: true,
            });
          }}
        />
      )}
      {recordModal && (
        <RecordPreviewModal
          records={recordModal.records}
          selectedId={recordModal.selectedId}
          edit={recordModal.edit}
          onClose={() => setRecordModal(null)}
          onSave={(record) =>
            dispatch({
              type: "update-message",
              id: recordModal.messageId,
              patch: {
                records: recordModal.records.map((item) =>
                  item.id === record.id ? record : item,
                ),
              },
            })
          }
        />
      )}
    </View>
  );
}
