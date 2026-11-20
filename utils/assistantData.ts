// Persisted history is authoritative. Direct agent replies are never appended a second time.
export type AiObject = Record<string, any>;
export interface AiMessage {
  id: string;
  blockId: string;
  role: "user" | "assistant";
  text: string;
  time: number;
  payload?: AiObject;
  image?: string;
  bulk?: AiObject[];
}
export interface AiChat {
  id: string;
  name: string;
  createdAt: number;
  preference: string;
  messages: AiMessage[];
}
export interface AiImage {
  uri: string;
  name: string;
  type: string;
}
// Same client-owned identity purpose as website generateId/generateMessageId, not a server record ID.
let sequence = 0;
export const aiId = () =>
  `msg-${Date.now().toString(36)}-${(++sequence).toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export const AI_PREFERENCES = [
  "Smart Expense Tracking",
  "Smart Income Tracking",
  "Smart Loan Tracking",
  "Subscription Tracking",
  "Product Management",
];
export const object = (value: unknown): AiObject | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as AiObject)
    : undefined;
export function decode(value: unknown): AiObject | undefined {
  if (object(value)) return object(value);
  if (typeof value !== "string") return undefined;
  try {
    return object(JSON.parse(value));
  } catch {
    return undefined;
  }
}
export function aiHistory(rows: unknown, account: string): AiChat[] {
  if (!Array.isArray(rows)) throw Error("Invalid AI history response.");
  const ids = new Set<string>();
  return rows.map((row) => {
    if (
      !row?.chatId ||
      row.userId !== account ||
      ids.has(row.chatId) ||
      !Array.isArray(row.messagesAndData)
    )
      throw Error("Invalid AI chat or account.");
    ids.add(row.chatId);
    const messages: AiMessage[] = [];
    row.messagesAndData.forEach((group: AiObject, gi: number) => {
      if (!Array.isArray(group.allMessages))
        throw Error("Invalid AI message group.");
      group.allMessages.forEach((block: AiObject, bi: number) => {
        const blockId = String(block.messageId || `${gi}-${bi}`);
        const bulk = Array.isArray(block.bulk_responses)
          ? block.bulk_responses.at(-1)
          : undefined;
        const pending = Array.isArray(bulk?.response)
          ? bulk.response
              .filter((row: AiObject) => row.status === "needs_input")
              .at(-1)
          : undefined;
        const pendingPayload = decode(pending?.response);
        (Array.isArray(block.messages) ? block.messages : []).forEach(
          (message: AiObject, mi: number) => {
            if (
              !["user", "assistant"].includes(message.role) ||
              typeof message.content !== "string"
            )
              return;
            const payload =
              message.role === "assistant"
                ? decode(message.content)
                : undefined;
            messages.push({
              id: `${row.chatId}:${gi}:${bi}:${mi}`,
              blockId,
              role: message.role,
              text: payload
                ? [payload.message, payload.response, payload.summary].find(
                    (value) => typeof value === "string",
                  ) || ""
                : message.content,
              time: Date.parse(block.createdAt || row.createdAt) || 0,
              payload:
                message.role === "assistant"
                  ? {
                      ...block,
                      ...payload,
                      ...([
                        "record_choice_required",
                        "taxonomy_choice_required",
                      ].includes(pendingPayload?.flow_type)
                        ? pendingPayload
                        : {}),
                      ...(bulk?.flow_type === "record_choice_required" &&
                      !payload?.flow_type
                        ? {
                            flow_type: bulk.flow_type,
                            session_id: bulk.session_id,
                            original_query: block.messages?.[0]?.content,
                            candidate_records: bulk.response,
                          }
                        : {}),
                    }
                  : undefined,
              image:
                message.role === "user" && /^https?:\/\//.test(block.image_url)
                  ? block.image_url
                  : undefined,
              bulk:
                message.role === "assistant" && Array.isArray(bulk?.response)
                  ? bulk.response
                  : undefined,
            });
          },
        );
      });
    });
    return {
      id: row.chatId,
      name: row.chatName || "New chat",
      createdAt: Date.parse(row.createdAt) || 0,
      preference: Array.isArray(row.pickedPreference)
        ? row.pickedPreference.at(-1) || ""
        : "",
      messages,
    };
  });
}
export function continuation(
  message: AiMessage,
  action: string,
  name?: string,
) {
  const data = message.payload;
  if (!data?.session_id)
    throw Error("This choice has no active session. Refresh history.");
  if (data.flow_type === "record_choice_required") {
    if (
      !["single_record", "multiple_records", "segment_records"].includes(action)
    )
      throw Error("Invalid record choice.");
    return {
      user_query: data.original_query || "",
      user_interrupted_value: action,
      session_id: data.session_id,
      pending_records: data.candidate_records || [],
      flow_type: data.flow_type,
    };
  }
  if (
    data.flow_type !== "taxonomy_choice_required" ||
    !name?.trim() ||
    !["select_existing_taxonomy", "create_new_taxonomy"].includes(action)
  )
    throw Error("Invalid taxonomy choice.");
  return {
    user_query: data.current_pending_record?.query || "",
    user_processed_query: [],
    image_url: "",
    user_interrupted_value: action,
    session_id: data.session_id,
    taxonomy_field_name: data.field_name || "",
    [action === "select_existing_taxonomy"
      ? "selected_taxonomy_name"
      : "new_taxonomy_name"]: name.trim(),
    optimized_expense_data:
      data.current_pending_record?.optimized_expense_data || {},
    flow_type: data.flow_type,
  };
}
export function latestChoice(chat?: AiChat) {
  const latest = chat?.messages.filter((m) => m.role === "assistant").at(-1);
  return ["record_choice_required", "taxonomy_choice_required"].includes(
    latest?.payload?.flow_type,
  )
    ? latest
    : undefined;
}
// Only explicit identifiers allow a Details/Edit action; prose is never treated as a saved record.
export function aiRecordTarget(record: AiObject) {
  for (const domain of [
    "expense",
    "income",
    "product",
    "subscription",
    "loan",
  ] as const) {
    const id = record[`${domain}Id`];
    if (typeof id === "string" && id) return { domain, id };
  }
  return undefined;
}
export function unwrapAiRecord(raw: AiObject): AiObject {
  let row = raw;
  for (let depth = 0; depth < 5; depth++) {
    if (aiRecordTarget(row)) return row;
    const next =
      object(row.expense) ||
      object(row.income) ||
      object(row.product) ||
      object(row.subscription) ||
      object(row.loan) ||
      object(row.data) ||
      decode(row.response);
    if (!next) return row;
    row = next;
  }
  return row;
}
export function aiRecords(payload?: AiObject): AiObject[] {
  if (!payload) return [];
  const result =
    payload.create_result?.data?.expense ||
    payload.create_result?.data ||
    payload.data;
  const rows =
    payload.processed_results ||
    payload.candidate_records ||
    result?.expenses ||
    result?.incomes ||
    result?.products ||
    result?.subscriptions ||
    result?.loans ||
    result?.records ||
    (aiRecordTarget(result || {}) ? result : undefined);
  return (Array.isArray(rows) ? rows : object(rows) ? [rows] : []).filter(
    object,
  );
}
export function missingFieldQuery(
  message: AiMessage | undefined,
  answer: string,
) {
  if (!message) return { query: answer, continuation: false };
  const legacy = [
    "Please provide required expense data to create expense",
    "Please specify the product you want to manage",
  ].some((value) => message.text.includes(value));
  const prior = legacy ? message.text.split(":").slice(1).join(":").trim() : "";
  return {
    query: prior ? `${prior} ${answer}` : answer,
    continuation: legacy || !!message.payload?.missing_required_expense_data,
  };
}
