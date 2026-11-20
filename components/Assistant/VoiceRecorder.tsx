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
    const stop = async () => {
      try {
        if (started.current) {
          started.current = false;
          await recorder.stop();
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
        const permission = await AudioModule.requestRecordingPermissionsAsync();
        if (!alive.current) return;
        if (!permission.granted) {
          setBlocked(!permission.canAskAgain);
          throw Error(
            "Microphone access was denied. You can continue with text.",
          );
        }
        sessionGuard.current();
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        if (!alive.current) {
          await stop();
          return;
        }
        await recorder.prepareToRecordAsync();
        started.current = true;
        if (!alive.current) {
          await stop();
          return;
        }
        recorder.record();
        setPhase("Recording");
      } catch (failure) {
        if (alive.current) {
          setError(getErrorMessage(failure));
          setPhase("");
        }
      }
    })();
    const sub = AppState.addEventListener("change", (state) => {
      // A first-use permission dialog can make iOS inactive before recording begins.
      if (state === "background" || (state !== "active" && started.current)) {
        alive.current = false;
        controller.current?.abort();
        void stop();
        callbacks.current.onCancel();
      }
    });
    return () => {
      alive.current = false;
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
    if (sending.current || !started.current) return;
    sending.current = true;
    setPhase("Transcribing...");
    try {
      sessionGuard.current();
      await recorder.stop();
      started.current = false;
      if (!alive.current) return;
      if (!recorder.uri) throw Error("No recording was saved. Record again.");
      controller.current = new AbortController();
      const transcript = await transcribeAiAudio(
        recorder.uri,
        sessionGuard.current,
        controller.current.signal,
      );
      if (alive.current) {
        sessionGuard.current();
        callbacks.current.onTranscribed(transcript);
      }
    } catch (failure) {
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
        <ScalePressable onPress={onCancel} className="min-h-11 justify-center">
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
