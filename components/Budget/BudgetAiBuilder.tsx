import { PlanningHeading } from "@/components/Planning/PlanningPresentation";
import { useEffect, useRef, useState } from "react";
import { Modal, Text, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import CommonButton from "@/components/CommonButton";
import { runBudgetInterview } from "@/api/apis/assistantService";
import { applyAiBudgetPlan } from "@/utils/aiBudget";
import type { AiObject } from "@/utils/assistantData";
import { getErrorMessage } from "@/utils/errrorHandler";

export default function BudgetAiBuilder({
  context,
  guard,
  onClose,
  onApply,
}: {
  context: AiObject;
  guard: () => void;
  onClose: () => void;
  onApply: (plan: { income: string; amounts: Record<string, string> }) => void;
}) {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<string[]>([]),
    [answer, setAnswer] = useState("");
  const [response, setResponse] = useState<AiObject>(),
    [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false),
    alive = useRef(true),
    request = useRef<AbortController | null>(null);
  // The parent freezes context for this panel and remounts it when the draft/account changes.
  const initial = useRef(context);
  const safe = () => {
    guard();
    if (!alive.current) throw Error("Budget interview closed.");
  };
  const run = async (restart = false) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    request.current = new AbortController();
    try {
      safe();
      const text = restart ? "" : answer.trim();
      const data = await runBudgetInterview(
        {
          ...initial.current,
          categories: initial.current.categories.map(
            ({ localId: _local, ...row }: AiObject) => row,
          ),
          answer: text,
          session_id: restart ? "" : response?.session_id || "",
        },
        safe,
        request.current.signal,
      );
      safe();
      setResponse(data);
      setAnswer("");
      setMessages((current) => [
        ...(restart ? [] : current),
        ...(text ? ["You: " + text] : []),
        [data.assistant_message, data.question].filter(Boolean).join("\n\n"),
      ]);
    } catch (failure) {
      if (alive.current) setError(getErrorMessage(failure));
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  useEffect(() => {
    alive.current = true;
    void run(true);
    return () => {
      alive.current = false;
      request.current?.abort();
    };
    // One interview per frozen draft/context; no duplicate start on answer renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1 gap-4 bg-white px-5"
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
        }}
      >
        <PlanningHeading title="AI Budget Builder" icon="sparkles-outline" />
        <Text className="text-xs text-primaryGray">
          {response?.question_number || 0} / {response?.total_questions || "-"}.
          Suggestions change your draft only.
        </Text>
        <FlashList
          data={messages}
          renderItem={({ item }) => (
            <Text
              selectable
              className="mb-3 rounded-2xl border border-inputFieldBorder bg-subtleSurface p-4 text-sm leading-6 text-primaryBlack"
            >
              {item}
            </Text>
          )}
        />
        {busy && (
          <View
            className="h-12 rounded bg-inputField"
            accessibilityRole="progressbar"
          />
        )}
        {!!error && (
          <Text
            accessibilityRole="alert"
            className="text-xs text-validationError"
          >
            {error}
          </Text>
        )}
        {response?.flow_type === "budget_session_completed" &&
        response.budget_plan ? (
          <>
            <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
              Review suggested allocations
            </Text>
            {response.budget_plan.categories?.map((row: AiObject) => (
              <Text
                key={row.categoryId}
                className="rounded-xl bg-lightPrimaryGreen p-3 text-sm text-primaryBlack"
              >
                {initial.current.categories.find(
                  (c: AiObject) => c.categoryId === row.categoryId,
                )?.categoryName || "Unknown category"}
                : {String(row.plannedAmount)}
              </Text>
            ))}
            <CommonButton
              buttonText="Apply to draft"
              condition={busy}
              onPressFunc={() => {
                try {
                  safe();
                  onApply(
                    applyAiBudgetPlan(
                      response.budget_plan,
                      initial.current.categories,
                      initial.current.expectedIncome,
                    ),
                  );
                } catch (failure) {
                  setError(getErrorMessage(failure));
                }
              }}
            />
          </>
        ) : (
          <>
            <TextInput
              value={answer}
              onChangeText={setAnswer}
              editable={!busy}
              multiline
              maxLength={2000}
              placeholder="Your answer"
              className="min-h-12 rounded-xl border border-inputFieldBorder bg-subtleSurface p-3 text-sm text-primaryBlack"
            />
            <CommonButton
              buttonText="Send answer"
              condition={busy || !answer.trim()}
              onPressFunc={() => {
                void run();
              }}
            />
          </>
        )}
        <CommonButton
          variant="secondary"
          buttonText="Restart interview"
          condition={busy}
          onPressFunc={() => {
            void run(true);
          }}
        />
        <CommonButton
          variant="secondary"
          buttonText="Close"
          onPressFunc={onClose}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}
