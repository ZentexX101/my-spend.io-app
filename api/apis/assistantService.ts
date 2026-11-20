import api from "@/utils/api";
import { agentEndpoint } from "@/utils/aiTransport";
import { aiHistory, type AiImage, type AiObject } from "@/utils/assistantData";
import { unpack } from "./catalogService";

// Main-backend history and mutations retain the existing auth/refresh instance.
export async function getAiHistory(account: string, signal?: AbortSignal) {
  const response = await api.get("/ai/all-chats", { signal });
  return aiHistory(unpack(response.data), account);
}
export async function changeAiChat(
  input: {
    kind: "preference" | "rename" | "delete";
    id: string;
    value?: string;
    exists: boolean;
    messageId: string;
  },
  guard: () => void,
) {
  guard();
  const id = encodeURIComponent(input.id);
  const config = { sessionGuard: guard, noAuthReplay: true };
  const response =
    input.kind === "delete"
      ? await api.delete(`/ai/delete-chat/${id}`, config)
      : input.kind === "rename"
        ? await api.patch(
            `/ai/rename-chat/${id}`,
            { chatName: input.value },
            config,
          )
        : input.exists
          ? await api.patch(
              `/ai/update-chat/${id}`,
              { pickedPreference: input.value, messageId: input.messageId },
              config,
            )
          : await api.post(
              "/ai/save-chat",
              {
                chatId: input.id,
                chatName: input.value,
                pickedPreference: input.value,
                messageId: input.messageId,
              },
              config,
            );
  unpack(response.data);
}
// Agent financial operations must NOT be replayed automatically after a timeout or 401.
export async function runAgent(
  body: AiObject,
  guard: () => void,
  signal?: AbortSignal,
) {
  guard();
  const { data } = await api.post(agentEndpoint("run-agent"), body, {
    timeout: 120000,
    noAuthReplay: true,
    sessionGuard: guard,
    signal,
  });
  if (data?.success === false || data?.error)
    throw Error(
      "AI returned an error. Check saved history before sending again.",
    );
  return data;
}
// Website extraction is unauthenticated; no session token is sent with the image upload.
export async function extractAiImage(
  image: AiImage,
  account: string,
  guard: () => void,
  signal?: AbortSignal,
) {
  if (
    !/^image\/(jpeg|png|webp|heic|heif)$/.test(image.type) ||
    !/^(file|content):/.test(image.uri)
  )
    throw Error("Choose a supported image from this device.");
  const form = new FormData();
  form.append("image", image as unknown as Blob);
  form.append("userId", account);
  const { data } = await api.post(agentEndpoint("upload"), form, {
    headers: { "Content-Type": "multipart/form-data" },
    skipSessionAuth: true,
    noAuthReplay: true,
    sessionGuard: guard,
    timeout: 120000,
    signal,
  });
  if (
    !data ||
    (typeof data.details !== "string" && !Array.isArray(data.records))
  )
    throw Error("No usable image extraction was returned.");
  return data as AiObject;
}
// Native recorded audio -> backend transcript, not an agent financial write.
export async function transcribeAiAudio(
  uri: string,
  guard: () => void,
  signal?: AbortSignal,
) {
  const form = new FormData();
  form.append("audio", {
    uri,
    type: "audio/m4a",
    name: "recording.m4a",
  } as unknown as Blob);
  const { data } = await api.post("/ai/transcribe", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 120000,
    noAuthReplay: true,
    sessionGuard: guard,
    signal,
  });
  const result = unpack<{ transcript: string }>(data);
  if (typeof result.transcript !== "string" || !result.transcript.trim())
    throw Error("No speech was detected. Record again or type your message.");
  return result.transcript.trim();
}
// Budget interview has its own session/quota; Apply never calls a Budget save endpoint.
export async function runBudgetInterview(
  body: AiObject,
  guard: () => void,
  signal?: AbortSignal,
) {
  const { data } = await api.post(
    agentEndpoint("budget-builder/session"),
    body,
    {
      timeout: 120000,
      noAuthReplay: true,
      sessionGuard: guard,
      signal,
    },
  );
  if (
    !data?.session_id ||
    (!data.question && !data.assistant_message && !data.budget_plan)
  )
    throw Error("Invalid Budget AI response.");
  return data as AiObject;
}
