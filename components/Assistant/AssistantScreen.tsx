// Local Assistant design workspace. No agent request or financial write occurs here.
import Logo from "@/assets/icons/ai/logo.svg";
import MenuIcon from "@/assets/icons/ai/menu.svg";
import ResetIcon from "@/assets/icons/ai/reset.svg";
import { HomeBottomNavigation } from "@/components/Home/HomeBottomNavigation";
import ScalePressable from "@/components/ui/ScalePressable";
import AssistantComposer from "@/components/Assistant/AssistantComposer";
import ChatHistory from "@/components/Assistant/ChatHistory";
import AssistantMessageView from "@/components/Assistant/AssistantMessageView";
import RecordPreviewModal from "@/components/Assistant/RecordPreviewModal";
import PreviewExamples from "@/components/Assistant/PreviewExamples";
import { chatReducer, initialChatState, createPreviewChat, previewId, exampleMessage, type AssistantMessage, type PreviewRecord, type RecordMode } from "@/utils/assistantPreview";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { KeyboardStickyView, useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const LIST_POSITION = { disabled: true };

export default function AssistantScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { showInfo } = useAlertDialog();
  const [ready, setReady] = useState(false);
  const [state, dispatch] = useReducer(chatReducer, undefined, initialChatState);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [recordModal, setRecordModal] = useState<{ messageId: string; selectedId: string; records: PreviewRecord[]; edit: boolean } | null>(null);
  const chat = state.chats.find((item) => item.id === state.activeId)!;
  const { draft, messages } = chat;
  const setDraft = useCallback((value: string) => dispatch({ type: "draft", value }), []);
  const list = useRef<FlashListRef<AssistantMessage>>(null);
  const nearBottom = useRef(true);
  const sending = useRef(false);
  useEffect(() => { sending.current = false; }, [chat.id, messages.length]);
  const { height } = useReanimatedKeyboardAnimation();
  const continuePreview = useCallback((id: string, mode: RecordMode) => dispatch({ type: "update-message", id, patch: { kind: "result", mode } }), []);
  const openRecord = useCallback((id: string, record: PreviewRecord, edit: boolean) => {
    const message = messages.find((item) => item.id === id);
    if (message?.records?.length) setRecordModal({ messageId: id, selectedId: record.id, records: message.records, edit });
  }, [messages]);
  const chooseCategory = useCallback((id: string, category: string) => dispatch({ type: "update-message", id, patch: { records: [{ id: "category-preview", name: "Category selection", amount: 0, category }] } }), []);
  const previewFeedback = useCallback((id: string) => dispatch({ type: "update-message", id, patch: { kind: undefined, text: "Preview dismissed. Retry/agent requests will become available after API integration; no request was made." } }), []);
  const viewAllExpenses = useCallback(() => router.navigate("/expense"), [router]);
  const renderMessage = useCallback(({ item }: { item: AssistantMessage }) => <AssistantMessageView message={item} onContinue={continuePreview} onRecord={openRecord} onChoose={chooseCategory} onFeedback={previewFeedback} onViewAll={viewAllExpenses} />, [continuePreview, openRecord, chooseCategory, previewFeedback, viewAllExpenses]);
  // Insets + footer stay in normal flow; only composer tracks the native keyboard.
  const keyboardSpace = useAnimatedStyle(() => ({ height: Math.max(0, -height.value - (72 + insets.bottom)) }));
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const newChat = () => { dispatch({ type: "new", chat: createPreviewChat() }); nearBottom.current = true; };
  const send = useCallback(() => {
    const text = draft.trim();
    if (!text || sending.current) return;
    sending.current = true;
    const time = Date.now();
    dispatch({ type: "append", messages: [
      { id: previewId(), role: "user", text, time },
      { id: previewId(), role: "assistant", text: "Preview only: AI responses will be available after API integration. Your message has not been sent to a server.", time },
    ] });
    nearBottom.current = true;
  }, [draft]);
  return <View className="flex-1 bg-white" style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
    {focused && <StatusBar style="dark" />}
    <View className="min-h-14 flex-row items-center justify-between px-2">
      <ScalePressable accessibilityRole="button" accessibilityLabel="Chat history" onPress={() => setHistoryOpen(true)} className="h-11 w-11 items-center justify-center">{({ pressed }) => <MenuIcon color={pressed ? "#00A46B" : "#545454"} />}</ScalePressable>
      <Text className="font-PlusJakartaSans-Regular text-[10px] text-primaryGray">Local design preview</Text>
      <ScalePressable accessibilityRole="button" accessibilityLabel="New chat" onPress={newChat} className="h-11 w-11 items-center justify-center">{({ pressed }) => <ResetIcon color={pressed ? "#00A46B" : "#545454"} />}</ScalePressable>
    </View>
    <View className="flex-1">
      <FlashList key={chat.id} ref={list} data={messages} keyExtractor={(item) => item.id} maintainVisibleContentPosition={LIST_POSITION} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20 }}
        onScroll={(event) => { const { contentSize, layoutMeasurement, contentOffset } = event.nativeEvent; nearBottom.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 80; }}
        onContentSizeChange={() => { if (nearBottom.current) list.current?.scrollToEnd({ animated: true }); }}
        ListHeaderComponent={<View className="mb-6 gap-8">
          <View className="items-center gap-3"><View className="p-2"><Logo /></View><Text className="font-PlusJakartaSans-Regular text-xs text-primaryGray">{new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</Text><Text className="max-w-[260px] text-center font-PlusJakartaSans-SemiBold text-xl text-primaryBlack">Welcome! Your Smart Finance Assistant</Text><Text className="max-w-[284px] text-center font-PlusJakartaSans-Regular text-xs leading-5 text-primaryGray">Just tell me what you spent or earned, I’ll handle the rest.</Text></View>
          <View className="gap-3"><Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">My Spend AI</Text><Text className="max-w-[240px] font-PlusJakartaSans-Regular text-xs leading-5 text-primaryBlack">Hi 👋 I’m here to make money tracking simple. What do you want to do?</Text><ScalePressable accessibilityRole="button" onPress={() => setDraft("Smart Expense Tracking")} className="self-start rounded border border-inputFieldBorder bg-white px-3 py-2"><Text className="font-PlusJakartaSans-Regular text-xs text-primaryBlack">Smart Expense Tracking</Text></ScalePressable></View>
          <ScalePressable accessibilityRole="button" onPress={() => setExamplesOpen(true)} className="min-h-11 justify-center self-start"><Text className="font-PlusJakartaSans-Regular text-xs text-primaryGreen">Preview examples · no API</Text></ScalePressable>
        </View>}
        renderItem={renderMessage} />
      {!ready && <View accessibilityRole="progressbar" accessibilityLabel="Preparing Assistant" style={StyleSheet.absoluteFillObject} className="gap-5 bg-white p-5"><View className="mt-8 h-16 w-16 self-center rounded-xl bg-inputField" /><View className="h-10 w-3/4 self-center rounded bg-inputField" /><View className="mt-8 h-24 rounded bg-inputField" /></View>}
    </View>
    <Animated.View style={keyboardSpace} />
    <KeyboardStickyView offset={{ closed: 0, opened: 72 + insets.bottom }}>
      <AssistantComposer value={draft} onChange={setDraft} onSend={send} onAttach={() => showInfo("Local image selection comes in sub-checkpoint 3E.", "Attachments")} onVoice={() => showInfo("Voice input comes in sub-checkpoint 3E.", "Voice")} />
    </KeyboardStickyView>
    <HomeBottomNavigation activeTab="assistant" onHome={() => router.dismissTo("/(tabs)/home")} onAssistant={() => {}} onAddExpense={() => router.push("/add-transaction")} />
    {historyOpen && <ChatHistory chats={state.chats} activeId={state.activeId} onClose={() => setHistoryOpen(false)} onNew={newChat} onSelect={(id) => { nearBottom.current = true; dispatch({ type: "select", id }); }} onRename={(id, name) => dispatch({ type: "rename", id, name })} onDelete={(id) => dispatch({ type: "delete", id, fallback: createPreviewChat() })} />}
    {examplesOpen && <PreviewExamples onClose={() => setExamplesOpen(false)} onSelect={(kind) => { nearBottom.current = true; dispatch({ type: "append", messages: [exampleMessage(kind)] }); }} />}
    {recordModal && <RecordPreviewModal records={recordModal.records} selectedId={recordModal.selectedId} edit={recordModal.edit} onClose={() => setRecordModal(null)} onSave={(record) => dispatch({ type: "update-message", id: recordModal.messageId, patch: { records: recordModal.records.map((item) => item.id === record.id ? record : item) } })} />}
  </View>;
}
