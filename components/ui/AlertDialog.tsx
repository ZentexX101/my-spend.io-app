import SuccessDialogContent from "@/components/ui/SuccessDialogContent";
import DestructiveDialogContent from "@/components/ui/DestructiveDialogContent";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type AlertType = "error" | "success" | "warning" | "info";
export type AlertPresentation =
  | "default"
  | "reminder-result"
  | "animated-success"
  | "destructive-confirm";

//AlertDialog component's props types
export interface AlertDialogProps {
  visible: boolean;
  onClose: () => void;
  message: string;
  type?: AlertType;
  title?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  showCancel?: boolean;
  loading?: boolean;
  presentation?: AlertPresentation;
}

// a object to controll the style of each alertType
const alertConfig: Record<
  AlertType,
  {
    icon: keyof typeof MaterialIcons.glyphMap;
    iconBg: string;
    iconColor: string;
  }
> = {
  error: { icon: "error-outline", iconBg: "#FEE2E2", iconColor: "#DC2626" },
  success: {
    icon: "check-circle-outline",
    iconBg: "#D1FAE5",
    iconColor: "#059669",
  },
  warning: { icon: "warning-amber", iconBg: "#FEF3C7", iconColor: "#D97706" },
  info: { icon: "info-outline", iconBg: "#DBEAFE", iconColor: "#2563EB" },
};

//default titiles for the types if the title is not given through props

const defaultTitles: Record<AlertType, string> = {
  error: "Error",
  success: "Success",
  warning: "Warning",
  info: "Information",
};

//alert dialog component
export const AlertDialog = ({
  visible,
  onClose,
  type = "info",
  title,
  message,
  confirmText = "OK",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  showCancel = false,
  loading = false,
  presentation = "default",
}: AlertDialogProps) => {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const config = alertConfig[type];
  const displayTitle = title || defaultTitles[type];

  // Keep two-action confirmations and other alert types on the existing layout.
  const isAnimatedSuccess =
    (type === "success" &&
      presentation === "animated-success" &&
      !showCancel) ||
    presentation === "reminder-result";
  const isDestructive = presentation === "destructive-confirm" && showCancel;

  const maxCardHeight = Math.max(0, height - insets.top - insets.bottom - 48);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <View
        className={`flex-1 items-center justify-center bg-black/50 ${
          isAnimatedSuccess ? "px-5" : "px-6"
        }`}
        style={
          isAnimatedSuccess
            ? {
                paddingTop: insets.top + 24,
                paddingBottom: insets.bottom + 24,
              }
            : undefined
        }
      >
        <View
          key={presentation}
          className={`w-full overflow-hidden shadow-xl ${
            isDestructive
              ? "max-w-[280px] rounded-[10px] border border-inputFieldBorder bg-dialogSurface"
              : `bg-white ${
                  isAnimatedSuccess
                    ? "max-w-[320px] rounded-xl border border-inputFieldBorder"
                    : "max-w-sm rounded-2xl"
                }`
          }`}
          style={
            isAnimatedSuccess || isDestructive
              ? { maxHeight: maxCardHeight }
              : undefined
          }
        >
          {isDestructive ? (
            <ScrollView
              style={{ flexGrow: 0 }}
              showsVerticalScrollIndicator={false}
            >
              <DestructiveDialogContent
                title={displayTitle}
                message={message}
                confirmText={confirmText}
                cancelText={cancelText}
                loading={loading}
                onCancel={onCancel || onClose}
                onConfirm={onConfirm || onClose}
              />
            </ScrollView>
          ) : isAnimatedSuccess ? (
            <ScrollView
              style={{ flexGrow: 0 }}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <SuccessDialogContent
                warning={
                  presentation === "reminder-result" && type !== "success"
                }
                reserveSecondary={presentation === "reminder-result"}
                secondaryText={showCancel ? cancelText : undefined}
                onSecondary={onCancel}
                title={displayTitle}
                message={message}
                confirmText={confirmText}
                loading={loading}
                onClose={onClose}
                onConfirm={onConfirm || onClose}
              />
            </ScrollView>
          ) : (
            <>
              <AlertHeader title={displayTitle} config={config} />

              <AlertBody message={message} />

              <AlertButtons
                showCancel={showCancel}
                loading={loading}
                config={config}
                cancelText={cancelText}
                confirmText={confirmText}
                onCancel={onCancel || onClose}
                onConfirm={onConfirm || onClose}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

// ==================== Sub Components ====================

//alert header
const AlertHeader = ({ title, config }: { title: string; config: any }) => (
  <View className="items-center pt-6 pb-4 px-6">
    <View
      className="w-14 h-14 rounded-full items-center justify-center mb-4"
      style={{ backgroundColor: config.iconBg }}
    >
      <MaterialIcons name={config.icon} size={32} color={config.iconColor} />
    </View>
    <Text className="text-lg font-semibold text-gray-900 text-center">
      {title}
    </Text>
  </View>
);

//alert message body

const AlertBody = ({ message }: { message: string }) => (
  <View className="px-6 pb-5">
    <Text className="text-[14px] text-gray-600 text-center leading-5">
      {message}
    </Text>
  </View>
);

//alert button section
interface AlertButtonsProps {
  showCancel: boolean;
  loading: boolean;
  config: any;
  cancelText: string;
  confirmText: string;
  onCancel: () => void;
  onConfirm: () => void;
}

const AlertButtons = ({
  showCancel,
  loading,
  config,
  cancelText,
  confirmText,
  onCancel,
  onConfirm,
}: AlertButtonsProps) => (
  <View className="flex-row border-t border-gray-100">
    {showCancel && (
      <TouchableOpacity
        onPress={onCancel}
        className="flex-1 py-4 items-center border-r border-gray-100 active:bg-gray-50"
        disabled={loading}
        activeOpacity={0.7}
      >
        <Text className="text-[15px] font-medium text-gray-600">
          {cancelText}
        </Text>
      </TouchableOpacity>
    )}
    <TouchableOpacity
      onPress={onConfirm}
      className="flex-1 py-4 items-center active:bg-gray-50"
      disabled={loading}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator size="small" color={config.iconColor} />
      ) : (
        <Text
          className="text-[15px] font-semibold"
          style={{ color: config.iconColor }}
        >
          {confirmText}
        </Text>
      )}
    </TouchableOpacity>
  </View>
);
