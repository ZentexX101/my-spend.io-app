// UI-only conversation model. Separate from financial providers and backend contracts.
export type RecordMode = "single" | "multiple" | "segment";
export type PreviewRecord = {
  id: string;
  name: string;
  amount: number;
  category: string;
};
export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: number;
  kind?: "review" | "result" | "report" | "taxonomy" | "error" | "loading";
  records?: PreviewRecord[];
  mode?: RecordMode;
  image?: PreviewImage;
  availableModes?: RecordMode[];
  recommendedMode?: RecordMode;
};
export type PreviewImage = { uri: string; name: string };
export type PreviewChat = {
  id: string;
  name: string;
  messages: AssistantMessage[];
  draft: string;
  createdAt: number;
  attachment?: PreviewImage;
  preferenceSelected?: boolean;
};
export type ChatState = { chats: PreviewChat[]; activeId: string };
export type ChatAction =
  | { type: "new"; chat: PreviewChat }
  | { type: "select"; id: string }
  | { type: "rename"; id: string; name: string }
  | { type: "delete"; id: string; fallback: PreviewChat }
  | { type: "draft"; value: string }
  | { type: "preference" }
  | { type: "attachment"; chatId: string; value?: PreviewImage }
  | { type: "append"; messages: AssistantMessage[]; preserveDraft?: boolean }
  | { type: "update-message"; id: string; patch: Partial<AssistantMessage> };
let sequence = 0;
export const previewId = () => `preview-${Date.now()}-${++sequence}`;
export const createPreviewChat = (): PreviewChat => ({
  id: previewId(),
  name: "New chat",
  messages: [],
  draft: "",
  createdAt: Date.now(),
});
export const initialChatState = (): ChatState => {
  const chat = createPreviewChat();
  return { chats: [chat], activeId: chat.id };
};
export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "attachment":
      return {
        ...state,
        chats: state.chats.map((chat) =>
          chat.id === action.chatId
            ? { ...chat, attachment: action.value }
            : chat,
        ),
      };
    case "new":
      return { chats: [action.chat, ...state.chats], activeId: action.chat.id };
    case "select":
      return state.chats.some((chat) => chat.id === action.id)
        ? { ...state, activeId: action.id }
        : state;
    case "rename":
      return action.name.trim()
        ? {
            ...state,
            chats: state.chats.map((chat) =>
              chat.id === action.id
                ? { ...chat, name: action.name.trim() }
                : chat,
            ),
          }
        : state;
    case "delete": {
      const remaining = state.chats.filter((chat) => chat.id !== action.id);
      const chats = remaining.length ? remaining : [action.fallback];
      return {
        chats,
        activeId: action.id === state.activeId ? chats[0].id : state.activeId,
      };
    }
    default:
      return {
        ...state,
        chats: state.chats.map((chat) => {
          if (chat.id !== state.activeId) return chat;
          if (action.type === "preference")
            return { ...chat, preferenceSelected: true };
          if (action.type === "draft") return { ...chat, draft: action.value };
          if (action.type === "append")
            return {
              ...chat,
              draft: action.preserveDraft ? chat.draft : "",
              attachment: action.preserveDraft ? chat.attachment : undefined,
              messages: [...chat.messages, ...action.messages],
              name:
                chat.messages.length === 0 && chat.name === "New chat"
                  ? action.messages[0]?.text.slice(0, 48) || chat.name
                  : chat.name,
            };
          return {
            ...chat,
            messages: chat.messages.map((message) =>
              message.id === action.id
                ? { ...message, ...action.patch, id: message.id }
                : message,
            ),
          };
        }),
      };
  }
}
export const sumRecords = (records: PreviewRecord[]) =>
  Math.round(records.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
export function groupRecords(
  records: PreviewRecord[],
): { category: string; records: PreviewRecord[]; total: number }[] {
  const groups = new Map<string, PreviewRecord[]>();
  for (const record of records)
    groups.set(record.category, [
      ...(groups.get(record.category) ?? []),
      record,
    ]);
  return [...groups].map(([category, items]) => ({
    category,
    records: items,
    total: sumRecords(items),
  }));
}

// Explicit examples, never inferred from the user's message or saved to providers.
export function exampleMessage(
  kind:
    | "single"
    | "grouped"
    | "multiple"
    | "report"
    | "taxonomy"
    | "error"
    | "empty-report"
    | "empty-review"
    | "loading",
): AssistantMessage {
  const records: PreviewRecord[] = [
    {
      id: previewId(),
      name: "Breakfast",
      amount: 50,
      category: "Food & Dining",
    },
    { id: previewId(), name: "Lunch", amount: 90, category: "Food & Dining" },
    { id: previewId(), name: "Dinner", amount: 80, category: "Food & Dining" },
    {
      id: previewId(),
      name: "Mobile phone",
      amount: 20000,
      category: "Electronics",
    },
    { id: previewId(), name: "Garlic", amount: 20, category: "Groceries" },
    { id: previewId(), name: "Onion", amount: 50, category: "Groceries" },
    { id: previewId(), name: "Potato", amount: 40, category: "Groceries" },
  ];
  const base = {
    id: previewId(),
    role: "assistant" as const,
    time: Date.now(),
    text: "Design example · not saved",
  };
  if (kind === "empty-report" || kind === "empty-review")
    return {
      ...base,
      kind: kind === "empty-report" ? "report" : "review",
      records: [],
    };
  if (kind === "single")
    return {
      ...base,
      kind: "result",
      mode: "single",
      records: [
        {
          id: previewId(),
          name: "Coffee",
          amount: 100,
          category: "Food & Dining",
        },
      ],
    };
  if (kind === "grouped" || kind === "multiple")
    return {
      ...base,
      kind: "review",
      records,
      availableModes:
        kind === "multiple"
          ? ["single", "multiple"]
          : ["single", "multiple", "segment"],
      recommendedMode: kind === "multiple" ? "multiple" : "segment",
    };
  return { ...base, kind, records: kind === "report" ? records : undefined };
}
