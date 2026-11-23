import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Text, View } from "react-native";
import ScalePressable from "@/components/ui/ScalePressable";
import { transcribeAiAudio } from "@/api/apis/assistantService";
import { getErrorMessage } from "@/utils/errrorHandler";
import { voiceFailureDiagnostic } from "@/utils/voiceDiagnostics";

// Temporary development diagnostics: never include audio, transcript or account data.
const voiceLog = (event: string, details = {}) => {
  if (typeof __DEV__ !== "undefined" && __DEV__)
    console.log(`[VoiceDebug] ${event}`, details);
};

export default function VoiceRecorder({
  guard,
  onCancel,
  onTranscribed,
}: {
  guard: () => void;
  onCancel: () => void;
  onTranscribed: (text: string) => void;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const status = useAudioRecorderState(recorder, 250);
  const callbacks = useRef({ guard, onCancel, onTranscribed });
  callbacks.current = { guard, onCancel, onTranscribed };
  const sessionGuard = useRef(guard);
  const alive = useRef(true),
    sending = useRef(false),
    started = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState("Preparing microphone...");
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const cleanupFile = () => {
    try {
      if (recorder.uri) new File(recorder.uri).delete();
    } catch {
      /* Already removed or recorder released. */
    }
  };
  useEffect(() => {
    alive.current = true;
    let permissionPending = true;
    let resume: ((active: boolean) => void) | undefined;
    voiceLog("recorder effect started", { appState: AppState.currentState });
    const stop = async () => {
      voiceLog("cleanup stop requested", { started: started.current });
      try {
        if (started.current) {
          started.current = false;
          await recorder.stop();
          voiceLog("cleanup stop completed");
        }
      } catch {
        /* Interruption may already have stopped it. */
      }
      cleanupFile();
      try {
        await setAudioModeAsync({ allowsRecording: false });
      } catch {
        /* Releasing a missing native session is safe. */
      }
    };
    void (async () => {
      try {
        voiceLog("permission requested");
        const permission = await AudioModule.requestRecordingPermissionsAsync();
        voiceLog("permission result", {
          granted: permission.granted,
          canAskAgain: permission.canAskAgain,
          alive: alive.current,
          appState: AppState.currentState,
        });
        if (!alive.current) return;
        // Android permission UI can report background until the app resumes.
        // Never start the microphone behind that UI or after the panel was closed.
        while (AppState.currentState !== "active") {
          voiceLog("waiting for active after permission");
          const active = await new Promise<boolean>((resolve) => {
            resume = resolve;
          });
          if (!active || !alive.current) return;
        }
        permissionPending = false;
        if (!permission.granted) {
          setBlocked(!permission.canAskAgain);
          throw Error(
            "Microphone access was denied. You can continue with text.",
          );
        }
        sessionGuard.current();
        voiceLog("audio mode requested");
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        voiceLog("audio mode ready", { alive: alive.current });
        if (!alive.current) {
          await stop();
          return;
        }
        voiceLog("prepare requested");
        await recorder.prepareToRecordAsync();
        voiceLog("prepare completed", { alive: alive.current });
        started.current = true;
        if (!alive.current) {
          await stop();
          return;
        }
        recorder.record();
        voiceLog("record called", { appState: AppState.currentState });
        setPhase("Recording");
      } catch (failure) {
        permissionPending = false;
        voiceLog("startup failed", {
          message: getErrorMessage(failure),
          alive: alive.current,
        });
        if (alive.current) {
          setError(getErrorMessage(failure));
          setPhase("");
        }
      }
    })();
    const sub = AppState.addEventListener("change", (state) => {
      voiceLog("recorder app state", {
        state,
        started: started.current,
        permissionPending,
      });
      if (permissionPending) {
        if (state === "active") {
          resume?.(true);
          resume = undefined;
        }
        return;
      }
      if (state === "background" || (state !== "active" && started.current)) {
        voiceLog("recorder cancelling for app state", { state });
        alive.current = false;
        controller.current?.abort();
        void stop();
        callbacks.current.onCancel();
      }
    });
    return () => {
      voiceLog("recorder effect cleanup", { started: started.current });
      alive.current = false;
      resume?.(false);
      resume = undefined;
      controller.current?.abort();
      sub.remove();
      void stop();
    };
    // One recorder session per mounted mic panel. Latest callbacks avoid stale chat closures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder]);
  useEffect(() => {
    if (
      started.current &&
      !sending.current &&
      status.durationMillis > 0 &&
      !status.isRecording
    ) {
      voiceLog("native recording interrupted", {
        durationMillis: status.durationMillis,
        isRecording: status.isRecording,
      });
      started.current = false;
      setPhase("");
      setError(
        "Recording was interrupted. Cancel and record again, or use text.",
      );
      cleanupFile();
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
    // Poll real recorder state; do not keep displaying a recording indicator after native interruption.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.isRecording, status.durationMillis]);
  const send = async () => {
    voiceLog("use recording pressed", {
      sending: sending.current,
      started: started.current,
    });
    if (sending.current || !started.current) return;
    sending.current = true;
    setPhase("Transcribing...");
    let stage = "stop_recording";
    try {
      sessionGuard.current();
      await recorder.stop();
      voiceLog("recording stopped for transcription");
      started.current = false;
      if (!alive.current) return;
      if (!recorder.uri) throw Error("No recording was saved. Record again.");
      controller.current = new AbortController();
      stage = "transcription_request";
      voiceLog("transcription request started");
      const transcript = await transcribeAiAudio(
        recorder.uri,
        sessionGuard.current,
        controller.current.signal,
      );
      voiceLog("transcription request succeeded");
      stage = "deliver_transcript";
      if (alive.current) {
        sessionGuard.current();
        callbacks.current.onTranscribed(transcript);
      }
    } catch (failure) {
      voiceLog("send failed", { stage, ...voiceFailureDiagnostic(failure) });
      if (alive.current) {
        setError(getErrorMessage(failure));
        setPhase("");
      }
    } finally {
      cleanupFile();
      sending.current = false;
    }
  };
  return (
    <View className="min-h-24 gap-2 p-3">
      <Text className="text-sm">
        {phase}{" "}
        {phase === "Recording"
          ? `${Math.floor(status.durationMillis / 1000)}s`
          : ""}
      </Text>
      {!!error && (
        <Text
          accessibilityRole="alert"
          className="text-xs text-validationError"
        >
          {error}
        </Text>
      )}
      {phase === "Transcribing..." && (
        <View className="h-3 w-3/4 rounded bg-inputField" />
      )}
      <View className="flex-row justify-between">
        <ScalePressable
          onPress={() => {
            voiceLog("cancel button pressed");
            onCancel();
          }}
          className="min-h-11 justify-center"
        >
          <Text className="text-xs text-primaryGray">Cancel</Text>
        </ScalePressable>
        {blocked && (
          <ScalePressable
            onPress={() => {
              void Linking.openSettings();
            }}
            className="min-h-11 justify-center"
          >
            <Text className="text-xs text-primaryGreen">Open settings</Text>
          </ScalePressable>
        )}
        <ScalePressable
          disabled={sending.current || phase !== "Recording"}
          onPress={() => {
            void send();
          }}
          className="min-h-11 justify-center"
        >
          <Text className="text-xs text-primaryGreen">Use recording</Text>
        </ScalePressable>
      </View>
    </View>
  );
}
