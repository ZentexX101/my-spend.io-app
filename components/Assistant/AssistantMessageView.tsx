// Message-specific UI is memoized so composing text does not rebuild record cards.
import CommonButton from "@/components/CommonButton";
import RecordResponseCard from "@/components/Assistant/RecordResponseCard";
import TaxonomyResponse from "@/components/Assistant/TaxonomyResponse";
import ReportResponse from "@/components/Assistant/ReportResponse";
import type {
  AssistantMessage,
  PreviewRecord,
  RecordMode,
} from "@/utils/assistantPreview";
import { memo } from "react";
import { Image } from "expo-image";
import { Text, View } from "react-native";

export default memo(function AssistantMessageView({
  message,
  onContinue,
  onRecord,
  onChoose,
  onFeedback,
  onViewAll,
}: {
  message: AssistantMessage;
  onContinue: (id: string, mode: RecordMode) => void;
  onRecord: (id: string, record: PreviewRecord, edit: boolean) => void;
  onChoose: (id: string, name: string) => void;
  onFeedback: (id: string) => void;
  onViewAll: () => void;
}) {
  return (
    <View
      className={`mb-5 ${message.role === "user" ? "items-end" : "items-start"}`}
    >
      {message.role === "assistant" && (
        <Text className="mb-1 font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          My Spend AI{" "}
          <Text className="text-[10px] text-primaryGray">
            {new Date(message.time).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </Text>
      )}
      <Text
        selectable
        className={`max-w-full font-PlusJakartaSans-Regular text-xs leading-5 text-primaryBlack ${message.role === "user" ? "rounded bg-inputField p-3" : ""}`}
      >
        {message.text}
      </Text>
      {message.image && (
        <Image
          source={{ uri: message.image.uri }}
          style={{ width: 160, height: 120, borderRadius: 8, marginTop: 8 }}
          contentFit="contain"
          accessibilityLabel={`Local attachment: ${message.image.name}`}
        />
      )}
      {(message.kind === "review" || message.kind === "result") && (
        <RecordResponseCard
          key={message.id}
          message={message}
          onContinue={onContinue}
          onRecord={onRecord}
        />
      )}
      {message.kind === "taxonomy" && (
        <TaxonomyResponse
          key={message.id}
          selected={message.records?.[0]?.category}
          onChoose={(name) => onChoose(message.id, name)}
        />
      )}
      {message.kind === "report" && (
        <ReportResponse
          key={message.id}
          records={message.records ?? []}
          onViewAll={onViewAll}
        />
      )}
      {message.kind === "loading" && (
        <View className="mt-3 w-full gap-3 rounded-lg border border-inputFieldBorder p-3">
          <Text className="text-xs text-primaryGray">
            Pending response design preview · no request running
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Response placeholder preview"
            className="gap-2"
          >
            <View className="h-3 rounded bg-inputField" />
            <View className="h-3 w-3/4 rounded bg-inputField" />
          </View>
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Dismiss pending preview"
            onPressFunc={() => onFeedback(message.id)}
          />
        </View>
      )}
      {message.kind === "error" && (
        <View className="mt-3 w-full gap-3 rounded-lg border border-destructive bg-destructiveLight p-3">
          <Text className="text-xs text-primaryBlack">
            Example: response could not be loaded.
          </Text>
          <CommonButton
            size="compact"
            variant="secondary"
            buttonText="Retry"
            onPressFunc={() => onFeedback(message.id)}
          />
        </View>
      )}
    </View>
  );
});
