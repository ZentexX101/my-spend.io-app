import LoadingPulse from "@/components/ui/LoadingPulse";
// API-backed Assistant; drafts stay local and saved history remains authoritative.
import Logo from "@/assets/icons/ai/logo.svg";
import MenuIcon from "@/assets/icons/ai/menu.svg";
import ResetIcon from "@/assets/icons/ai/reset.svg";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import ScalePressable from "@/components/ui/ScalePressable";
import ScrollIndicator from "@/components/ui/ScrollIndicator";
import AssistantComposer from "@/components/Assistant/AssistantComposer";
import ChatHistory from "@/components/Assistant/ChatHistory";
import LiveMessageView from "@/components/Assistant/LiveMessageView";
import { useAssistantData } from "@/hooks/useAssistantData";
import {
  AI_PREFERENCES,
  aiRecordTarget,
  type AiMessage,
  type AiObject,
} from "@/utils/assistantData";
import { type Href } from "expo-router";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useIsFocused } from "@react-navigation/native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useRef, useState } from "react";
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
// Temporary development diagnostics; omit chat IDs, drafts and user data.
const voiceLog = (event: string, details = {}) => {
  if (typeof __DEV__ !== "undefined" && __DEV__)
    console.log(`[VoiceDebug] ${event}`, details);
};
const AnimatedMessages = Animated.createAnimatedComponent(FlashList<AiMessage>);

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
  const ai = useAssistantData();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [voice, setVoice] = useState(false);
  const pickingImage = useRef(false);
  const mounted = useRef(true);
  const chatId = ai.activeId;
  const selectedChat = useRef("");
  selectedChat.current = `${ai.account}:${chatId}`;
  const draft = ai.draft;
  const messages = ai.chat?.messages || [];
  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener("change", (status) => {
      voiceLog("screen app state", { status });
      // iOS permission prompts briefly become inactive; the recorder handles actual interruptions.
      if (status === "background") {
        voiceLog("screen closing voice for background");
        setVoice(false);
      }
    });
    return () => {
      mounted.current = false;
      listener.remove();
    };
  }, []);
  useEffect(() => {
    voiceLog("screen resetting voice for chat/focus effect", { focused });
    setVoice(false);
  }, [chatId, focused]);
  const setDraft = ai.setDraft;
  const list = useRef<FlashListRef<AiMessage>>(null);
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
  const { height } = useReanimatedKeyboardAnimation();
  const openRecord = useCallback(
    (record: AiObject, edit: boolean) => {
      const target = aiRecordTarget(record);
      if (target)
        navigate(() =>
          router.push({
            pathname:
              "/" +
              (edit ? "edit-" : "") +
              target.domain +
              (edit ? "" : "-details"),
            params: { id: target.id },
          } as Href),
        );
    },
    [navigate, router],
  );
  const renderMessage = ({ item }: { item: AiMessage }) => (
    <LiveMessageView
      message={item}
      active={ai.choice?.id === item.id}
      busy={ai.busy || !!ai.uncertain}
      onChoice={(message, action, name) => {
        void ai.send(message, action, name);
      }}
      onRecord={openRecord}
      onViewAll={() => {
        const routes: Record<string, Href> = {
          "Smart Expense Tracking": "/expense",
          "Smart Income Tracking": "/income",
          "Smart Loan Tracking": "/loan",
          "Subscription Tracking": "/subscription",
          "Product Management": "/product",
        };
        const route = routes[ai.chat?.preference || ""];
        if (route) navigate(() => router.push(route));
      }}
    />
  );
  const pickImage = async () => {
    if (pickingImage.current) return;
    pickingImage.current = true;
    const selectedId = selectedChat.current;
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
        if (selectedId === selectedChat.current)
          ai.setAttachment({
            uri: asset.uri,
            name: asset.fileName || "receipt.jpg",
            type: asset.mimeType || "image/jpeg",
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
    ai.select();
    nearBottom.current = true;
  };
  const send = () => {
    nearBottom.current = true;
    void ai.send();
  };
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
          My Spend AI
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
          key={chatId}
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
                {AI_PREFERENCES.map((preference) => (
                  <ScalePressable
                    key={preference}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: ai.chat?.preference === preference,
                      disabled: ai.busy,
                    }}
                    disabled={ai.busy}
                    onPress={() => {
                      void ai.manage("preference", chatId, preference);
                    }}
                    className={`self-start rounded border px-3 py-2 ${ai.chat?.preference === preference ? "border-primaryGreen bg-lightPrimaryGreen" : "border-inputFieldBorder bg-white"}`}
                  >
                    <Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack">
                      {preference}
                    </Text>
                  </ScalePressable>
                ))}
              </View>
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
        {(!ready || (ai.history.isPending && !!ai.account)) && (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Preparing Assistant"
            style={StyleSheet.absoluteFillObject}
            className="bg-white p-5"
          >
            <LoadingPulse className="gap-5">
            <View className="mt-8 h-16 w-16 self-center rounded-xl bg-inputField" />
            <View className="h-10 w-3/4 self-center rounded bg-inputField" />
            <View className="mt-8 h-24 rounded bg-inputField" />
            </LoadingPulse>
          </View>
        )}
      </View>
      {(ai.busy || ai.error || ai.history.error || ai.uncertain) && (
        <View className="gap-2 px-5 py-2">
          {ai.busy && (
            <View accessibilityRole="progressbar" className="gap-2">
              <Text className="text-xs text-primaryGray">
                {ai.pendingText || "Loading..."}
              </Text>
              <LoadingPulse className="h-3 w-3/4 rounded bg-inputField" />
            </View>
          )}
          {!!ai.error && (
            <Text
              accessibilityRole="alert"
              className="text-xs text-validationError"
            >
              {ai.error}
            </Text>
          )}
          {!!ai.history.error && (
            <Text className="text-xs text-validationError">
              Unable to load chat history.
            </Text>
          )}
          {!ai.busy && (
            <ScalePressable
              onPress={() => {
                void ai.verify();
              }}
              className="min-h-11 justify-center"
            >
              <Text className="text-xs text-primaryGreen">Check history</Text>
            </ScalePressable>
          )}
        </View>
      )}
      <Text className="px-5 pb-2 text-[10px] text-primaryGray">
        {Math.max(0, 3 - ai.usage)} of 3 daily AI chats remaining
      </Text>
      <Animated.View style={keyboardSpace} />
      <KeyboardStickyView offset={{ closed: 0, opened: 72 + insets.bottom }}>
        <AssistantComposer
          key={`${ai.account}:${chatId}`}
          value={draft}
          onChange={setDraft}
          onSend={send}
          onAttach={pickImage}
          disabled={ai.busy || !!ai.uncertain}
          attachment={ai.attachment}
          onRemoveImage={() => ai.setAttachment(undefined)}
          voice={voice && focused}
          onVoice={() => {
            voiceLog("mic pressed", { focused });
            Keyboard.dismiss();
            setVoice(true);
          }}
          onCancelVoice={() => {
            voiceLog("screen received recorder cancel");
            setVoice(false);
          }}
          onTranscribed={(text) => {
            voiceLog("screen received transcript; closing voice");
            setDraft(text);
            setVoice(false);
          }}
          guard={ai.guard}
        />
      </KeyboardStickyView>
      <HomeBottomNavigation
        onHome={() => navigate(() => router.dismissTo("/(tabs)/home"))}
        onAssistant={() => {}}
        onAddExpense={() => navigate(() => router.push("/add-transaction"))}
      />
      {historyOpen && (
        <ChatHistory
          chats={ai.chats}
          activeId={chatId}
          onClose={() => setHistoryOpen(false)}
          onNew={newChat}
          onSelect={(id) => {
            nearBottom.current = true;
            ai.select(id);
          }}
          onRename={(id, name) => {
            setHistoryOpen(false);
            void ai.manage("rename", id, name);
          }}
          onDelete={(id) => {
            setHistoryOpen(false);
            void ai.manage("delete", id);
          }}
        />
      )}
    </View>
  );
}
