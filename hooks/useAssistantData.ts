import { useAuth } from "@/providers/AuthContexProvider";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  changeAiChat,
  extractAiImage,
  getAiHistory,
  runAgent,
} from "@/api/apis/assistantService";
import {
  aiId,
  AI_PREFERENCES,
  continuation,
  latestChoice,
  missingFieldQuery,
  type AiImage,
  type AiMessage,
  type AiObject,
} from "@/utils/assistantData";
import { agentEndpoint } from "@/utils/aiTransport";
import { dailyUsage, AI_DAILY_LIMIT } from "@/utils/aiDailyUsage";
import { getErrorMessage } from "@/utils/errrorHandler";

export function useAssistantData() {
  const { user, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const mounted = useRef(true);
  const request = useRef<AbortController | null>(null);
  const client = useQueryClient();
  const [activeId, setActive] = useState(aiId);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<AiImage>();
  const [error, setError] = useState("");
  const [usage, setUsage] = useState(0);
  const [pendingText, setPendingText] = useState("");
  const [unknownChats, setUnknownChats] = useState<
    Record<string, { chatId: string; messageId: string }>
  >({});
  const uncertain = unknownChats[activeId];
  const locked = useRef(false);
  const generation = useRef(0);
  const [busy, setBusy] = useState(false);
  const key = ["aiChats", account];
  const history = useQuery({
    queryKey: key,
    enabled: !!account && !isLoading,
    queryFn: ({ signal }) => getAiHistory(account!, signal),
    retry: 1,
    meta: { persist: false },
  });
  const chats = account && !isLoading ? history.data || [] : [];
  const chat = chats.find((c) => c.id === activeId);
  const choice = latestChoice(chat);
  // No persisted mutation/outbox and no TanStack automatic financial retries.
  const mutation = useMutation({
    mutationFn: async (work: () => Promise<void>) => work(),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const guard = () => {
    if (!account || isLoading || owner.current !== account || !mounted.current)
      throw Error("Your account has changed. Open AI again.");
  };
  const refreshUsage = () => {
    if (account)
      void dailyUsage(account).then((value) => {
        if (mounted.current && owner.current === account) setUsage(value);
      });
  };
  useEffect(() => {
    setActive(aiId());
    setDraft("");
    setAttachment(undefined);
    setError("");
    setUnknownChats({});
    setUsage(0);
    request.current?.abort();
    generation.current++;
    locked.current = false;
    setBusy(false);
    setPendingText("");
    refreshUsage();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshUsage();
    });
    return () => sub.remove();
    // Account-specific reset; foreground handles device calendar-day rollover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  const reconcileEntities = (intent?: string) => {
    if (["read", "report", "hi_hello"].includes(intent || "")) return;
    // Agent owns writes. Invalidations reread entities; never duplicate its POST/PATCH/DELETE.
    // Once a request may have run, reconcile all potentially affected feature families.
    for (const prefix of [
      "expenses",
      "incomes",
      "products",
      "subscriptions",
      "loans",
      "catalog",
      "budgets",
      "notes",
      "homeStats",
      "reports",
      "expenseAlarms",
      "productAlarms",
      "subscriptionAlarms",
      "loanAlarms",
      "latestAlarm",
    ])
      void client.invalidateQueries({ queryKey: [prefix, account] });
  };
  const refresh = async () => {
    guard();
    const rows = await client.fetchQuery({
      queryKey: key,
      queryFn: ({ signal }) => getAiHistory(account!, signal),
      staleTime: 0,
    });
    guard();
    return rows;
  };
  const operate = async (work: () => Promise<void>) => {
    if (locked.current) return;
    const operation = ++generation.current;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      guard();
      await mutation.mutateAsync(work);
    } catch (failure) {
      if (mounted.current && owner.current === account)
        setError(getErrorMessage(failure));
    } finally {
      if (generation.current === operation) {
        locked.current = false;
        if (mounted.current && owner.current === account) {
          setBusy(false);
          setPendingText("");
        }
      }
    }
  };
  const select = (id?: string) => {
    if (locked.current || (id && !chats.some((c) => c.id === id))) return;
    setActive(id || aiId());
    setDraft("");
    setAttachment(undefined);
    setError("");
  };
  const manage = (
    kind: "preference" | "rename" | "delete",
    id: string,
    value?: string,
  ) =>
    operate(async () => {
      if (kind !== "preference" && !chats.some((c) => c.id === id))
        throw Error("Refresh your chat history first.");
      if (kind !== "delete" && !value?.trim())
        throw Error("Enter a name or preference.");
      if (kind === "preference" && unknownChats[id])
        throw Error("Check the unresolved result before changing this chat.");
      if (kind === "preference" && !AI_PREFERENCES.includes(value!))
        throw Error("Choose a supported preference.");
      if (
        kind === "preference" &&
        chats.find((c) => c.id === id)?.preference === value
      )
        return;
      await changeAiChat(
        {
          kind,
          id,
          value: value?.trim(),
          exists: chats.some((c) => c.id === id),
          messageId: aiId(),
        },
        guard,
      );
      await refresh();
      if (kind === "delete" && id === activeId) {
        setActive(aiId());
        setDraft("");
        setAttachment(undefined);
      }
    });
  const send = (source?: AiMessage, action?: string, name?: string) =>
    operate(async () => {
      if (uncertain)
        throw Error(
          "Check history before sending another request in this chat.",
        );
      if (!chat?.preference)
        throw Error("Choose what you want to track first.");
      if (source && source.id !== choice?.id)
        throw Error("This choice is no longer active. Refresh history.");
      const text = draft.trim();
      if (!source && !text && !attachment) return;
      const started = new Date();
      // Record/taxonomy and missing-field answers are continuations, not another top-level charge.
      const missing = missingFieldQuery(
        chat.messages.filter((m) => m.role === "assistant").at(-1),
        text,
      );
      const charge = !source && !missing.continuation;
      if (charge && (await dailyUsage(account!)) >= AI_DAILY_LIMIT)
        throw Error(
          "You have used today's 3 AI chats. Your history is still available.",
        );
      guard();
      const messageId = aiId();
      const id = activeId;
      agentEndpoint("run-agent"); // Configuration errors happen before any financial request.
      const body: AiObject = {
        user_query: missing.query,
        userId: account,
        chatId: id,
        messageId,
        user_preference: chat.preference,
        user_interrupted_value: "",
        session_id: "",
        pending_records: [],
        flow_type: "",
      };
      if (source) Object.assign(body, continuation(source, action || "", name));
      setPendingText(
        source ? "Submitting your choice..." : text || "Processing image...",
      );
      request.current = new AbortController();
      if (!source && attachment) {
        const image = await extractAiImage(
          attachment,
          account!,
          guard,
          request.current.signal,
        );
        guard();
        Object.assign(body, {
          user_query: image.details || "",
          user_processed_query: image.records || [],
          image_url: image.image_url || "",
          content_type: image.content_type,
          is_bulk_input: false,
        });
      }
      guard();
      let reachedAgent = false;
      try {
        reachedAgent = true;
        await runAgent(body, guard, request.current.signal);
        if (charge) await dailyUsage(account!, true, started);
        guard();
        refreshUsage();
        setDraft("");
        setAttachment(undefined);
        const rows = await refresh();
        const saved = rows
          .find((c) => c.id === id)
          ?.messages.find(
            (m) => m.role === "assistant" && m.blockId === messageId,
          );
        reconcileEntities(saved?.payload?.what_user_wants);
        if (!saved)
          throw Error(
            "The agent replied, but its saved result is not available yet.",
          );
      } catch (failure) {
        if (reachedAgent && mounted.current && owner.current === account) {
          setUnknownChats((current) => ({
            ...current,
            [id]: { chatId: id, messageId },
          }));
          reconcileEntities();
          // Read-only recovery. Never retry a potentially completed financial request.
          try {
            await refresh();
          } catch {
            /* Preserve the last readable history. */
          }
          throw Error(
            `${getErrorMessage(failure)} Result may have been saved. Use Check history; do not submit it again until verified.`,
          );
        }
        throw failure;
      }
    });
  const verify = () =>
    operate(async () => {
      const rows = await refresh();
      reconcileEntities();
      if (
        uncertain &&
        !rows
          .find((c) => c.id === uncertain.chatId)
          ?.messages.some((m) => m.blockId === uncertain.messageId)
      )
        throw Error(
          "No matching saved result yet. Check the relevant log before submitting again; the financial outcome is still unknown.",
        );
      setUnknownChats((current) => {
        const next = { ...current };
        delete next[activeId];
        return next;
      });
    });
  return {
    user,
    account,
    chats,
    chat,
    activeId,
    select,
    draft,
    setDraft,
    attachment,
    setAttachment,
    error,
    usage,
    busy,
    pendingText,
    uncertain,
    history,
    choice,
    guard,
    manage,
    send,
    verify,
  };
}
