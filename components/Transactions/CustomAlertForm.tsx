// Custom Alert configuration inside the shared sheet; no alarm is scheduled here.
// Date, time and message pickers update the local draft, not a backend alarm.
import InfoIcon from "@/assets/icons/transactions/alert-date-info.svg";
import IncomeIconButton, {
  IncomeIcon,
} from "@/components/Income/IncomeIconButton";
import TransactionSelectField from "@/components/Transactions/TransactionSelectField";
import AlertMessageField from "@/components/Transactions/AlertMessageField";
import AlertMessagePicker from "@/components/Transactions/AlertMessagePicker";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";
import CalendarDatePicker from "@/components/ui/CalendarDatePicker";
import TimeWheelPicker from "@/components/ui/TimeWheelPicker";
import FieldError from "@/components/ui/FieldError";
import ScalePressable from "@/components/ui/ScalePressable";
import type { useCustomAlertDraft } from "@/hooks/useCustomAlertDraft";
import { formatAlertTime } from "@/utils/alert";
import { ALERT_MESSAGE_PICKER_HEIGHT } from "@/utils/constants/alert";
import { getBelowPickerSpace } from "@/utils/pickerPosition";
import { formatDateOnly } from "@/utils/date";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutRectangle,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";

interface CustomAlertFormProps {
  controller: ReturnType<typeof useCustomAlertDraft>;
  messageTemplates?: { id: string; name: string }[];
  showCardField?: boolean;
  allowAdd?: boolean;
  allowEmail?: boolean;
  allowDeleteLast?: boolean;
  emailOnly?: boolean;
}

type ActivePicker =
  | { id: string; type: "time" }
  | { id: string; type: "date" | "message"; anchor: LayoutRectangle };

function ChannelChoice({
  label,
  checked,
  alertNumber,
  onPress,
}: {
  label: string;
  checked: boolean;
  alertNumber: number;
  onPress: () => void;
}) {
  return (
    <ScalePressable
      accessibilityRole="checkbox"
      accessibilityLabel={`Alert ${alertNumber}: ${label}`}
      accessibilityState={{ checked }}
      onPress={onPress}
      className="min-h-11 min-w-11 flex-row items-center justify-center gap-1 px-1 web:cursor-pointer"
    >
      <View
        className={`h-3 w-3 items-center justify-center rounded-sm border ${
          checked
            ? "border-primaryGreen bg-primaryGreen"
            : "border-primaryGray bg-white"
        }`}
      >
        {checked && (
          <IncomeIcon name="checkmark" size={10} className="text-white" />
        )}
      </View>

      <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
        {label}
      </Text>
    </ScalePressable>
  );
}

export default function CustomAlertForm({
  controller,
  messageTemplates,
  showCardField = true,
  allowAdd = true,
  allowEmail = false,
  allowDeleteLast = false,
  emailOnly = false,
}: CustomAlertFormProps) {
  const {
    draft,
    errors,
    validationAttempt,
    updateCard,
    updateChannels,
    updateRow,
    addAlert,
    removeAlert,
    customMessageIds,
    startCustomMessage,
    selectMessageTemplate,
  } = controller;
  const rootRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const dateFields = useRef<Record<string, View | null>>({});
  const messageFields = useRef<Record<string, View | null>>({});
  const messageInputs = useRef<Record<string, TextInput | null>>({});
  const rowPositions = useRef<Record<string, number>>({});
  const cardFocused = useRef(false);
  const focusedMessageId = useRef<string | null>(null);
  const [autoFocusMessageId, setAutoFocusMessageId] = useState<string | null>(
    null,
  );
  const scrollOffset = useRef(0);
  const contentHeight = useRef(0);
  const scrollHeight = useRef(0);
  const reduceMotion = useReducedMotion();
  const [extraSpace, setExtraSpace] = useState(0);
  const [isPositioning, setIsPositioning] = useState(false);
  const pendingScroll = useRef<{
    id: string;
    request: number;
    target: number;
    phase: "space" | "scroll" | "measure";
  } | null>(null);
  const pendingPicker = useRef<{
    id: string;
    type: "date" | "message" | "time";
  } | null>(null);
  const requestId = useRef(0);
  const handledAttempt = useRef(0);
  const scrollToAdded = useRef(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [activePicker, setActivePicker] = useState<ActivePicker | null>(null);

  const revealFocusedField = useCallback(() => {
    requestAnimationFrame(() => {
      if (cardFocused.current) {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        return;
      }
      const id = focusedMessageId.current;
      if (!id) return;
      rootRef.current?.measureInWindow((_rootX, rootY, _width, rootHeight) => {
        messageInputs.current[id]?.measureInWindow((_x, y, _width, height) => {
          if (focusedMessageId.current !== id) return;
          const bottom = rootY + rootHeight - 12;
          const delta =
            y + height > bottom
              ? y + height - bottom
              : y < rootY + 8
                ? y - rootY - 8
                : 0;
          if (delta)
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollOffset.current + delta),
              animated: false,
            });
        });
      });
    });
  }, []);

  const finishMessageScroll = useCallback(() => {
    const pending = pendingScroll.current;
    if (!pending || pending.phase !== "scroll") return;
    pending.phase = "measure";
    // Native coordinates after scrolling avoid estimated/drifting anchors.
    rootRef.current?.measureInWindow((rootX, rootY) => {
      messageFields.current[pending.id]?.measureInWindow(
        (x, y, width, height) => {
          if (pending.request !== requestId.current) return;
          pendingScroll.current = null;
          setIsPositioning(false);
          setActivePicker({
            id: pending.id,
            type: "message",
            anchor: { x: x - rootX, y: y - rootY, width, height },
          });
        },
      );
    });
  }, []);

  const startMessageScroll = useCallback(() => {
    const pending = pendingScroll.current;
    if (!pending || pending.phase !== "space") return;
    pending.phase = "scroll";
    scrollRef.current?.scrollTo({ y: pending.target, animated: !reduceMotion });
  }, [reduceMotion]);

  // Only anchored pickers need native measurements; Time is centred in the body.
  const showPicker = useCallback(
    (type: "date" | "message" | "time", id: string) => {
      const request = ++requestId.current;
      if (type === "time") {
        setActivePicker({ id, type });
        return;
      }
      rootRef.current?.measureInWindow(
        (rootX, rootY, _rootWidth, rootHeight) => {
          const fields = type === "date" ? dateFields : messageFields;
          fields.current[id]?.measureInWindow((x, y, width, height) => {
            if (requestId.current !== request) return;
            if (type === "message") {
              // Keep the end of even a tall custom editor visible on small screens.
              const panelHeight = Math.min(
                ALERT_MESSAGE_PICKER_HEIGHT,
                Math.max(0, rootHeight - Math.min(height, 80) - 12),
              );
              const space = getBelowPickerSpace({
                fieldBottom: y - rootY + height,
                viewportHeight: rootHeight,
                contentHeight: contentHeight.current,
                offset: scrollOffset.current,
                panelHeight,
              });
              if (space.targetOffset - scrollOffset.current > 2) {
                pendingScroll.current = {
                  id,
                  request,
                  target: space.targetOffset,
                  phase: "space",
                };
                setIsPositioning(true);
                if (space.extraSpace > 0) setExtraSpace(space.extraSpace + 2);
                else startMessageScroll();
                return;
              }
            }
            setActivePicker({
              id,
              type,
              anchor: { x: x - rootX, y: y - rootY, width, height },
            });
          });
        },
      );
    },
    [startMessageScroll],
  );
  const showPendingPicker = useCallback(
    (pending: { type: "date" | "message" | "time"; id: string }) => {
      showPicker(pending.type, pending.id);
    },
    [showPicker],
  );

  const { schedule: schedulePickerOpen, cancel: cancelPickerOpen } =
    useLayoutSettledCallback(showPendingPicker, viewportHeight);

  const closePicker = useCallback(() => {
    requestId.current += 1;
    pendingPicker.current = null;
    pendingScroll.current = null;
    cancelPickerOpen();
    setExtraSpace(0);
    setIsPositioning(false);
    setActivePicker(null);
  }, [cancelPickerOpen]);

  useEffect(() => {
    if (!isPositioning) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        closePicker();
        return true;
      },
    );
    return () => subscription.remove();
  }, [isPositioning, closePicker]);

  const openPicker = (type: "date" | "message" | "time", id: string) => {
    closePicker();
    cardFocused.current = false;
    focusedMessageId.current = null;

    if (Keyboard.isVisible()) {
      pendingPicker.current = { id, type };
      Keyboard.dismiss();
      return;
    }

    showPicker(type, id);
  };

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", revealFocusedField);
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      const pending = pendingPicker.current;
      pendingPicker.current = null;

      if (pending) schedulePickerOpen(pending);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, [revealFocusedField, schedulePickerOpen]);

  // Reject unfinished native measurements when leaving this form.
  useEffect(
    () => () => {
      requestId.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (handledAttempt.current === validationAttempt) return;
    handledAttempt.current = validationAttempt;
    cardFocused.current = false;
    focusedMessageId.current = null;
    Keyboard.dismiss();
    closePicker();
    const frame = requestAnimationFrame(() => {
      const first = draft.rows.find((row) => errors.byId[row.id]);
      const y =
        errors.cardLastDigits || errors.rows
          ? 0
          : first
            ? rowPositions.current[first.id] || 0
            : 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [validationAttempt, draft.rows, errors, closePicker]);

  const currentRow = draft.rows.find((row) => row.id === activePicker?.id);
  const removeReminder = (id: string) => {
    if (!allowDeleteLast && draft.rows.length <= 1) return;

    closePicker();
    focusedMessageId.current = null;
    setAutoFocusMessageId(null);
    scrollToAdded.current = false;
    Keyboard.dismiss();

    delete dateFields.current[id];
    delete messageFields.current[id];
    delete messageInputs.current[id];
    delete rowPositions.current[id];

    removeAlert(id);
  };
  return (
    <View
      ref={rootRef}
      collapsable={false}
      className="flex-1"
      onLayout={(event) => {
        setViewportHeight(event.nativeEvent.layout.height);
        revealFocusedField();
        if (activePicker || pendingScroll.current) closePicker();
      }}
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEnabled={activePicker === null && !isPositioning}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollOffset.current = event.nativeEvent.contentOffset.y;
          const pending = pendingScroll.current;
          if (
            pending?.phase === "scroll" &&
            Math.abs(scrollOffset.current - pending.target) <= 2
          )
            finishMessageScroll();
        }}
        onMomentumScrollEnd={finishMessageScroll}
        onLayout={(event) => {
          scrollHeight.current = event.nativeEvent.layout.height;
          revealFocusedField();
        }}
        onContentSizeChange={(_width, height) => {
          contentHeight.current = height;
          scrollOffset.current = Math.min(
            Math.max(0, scrollOffset.current),
            Math.max(0, height - scrollHeight.current),
          );
          const pending = pendingScroll.current;
          if (
            pending?.phase === "space" &&
            height - scrollHeight.current >= pending.target - 1
          )
            startMessageScroll();
          revealFocusedField();
          if (scrollToAdded.current) {
            scrollToAdded.current = false;
            scrollRef.current?.scrollToEnd({ animated: false });
          }
        }}
      >
        {showCardField && (
          <>
            <View
              className={`min-h-[60px] rounded border bg-inputField px-2 py-3 ${errors.cardLastDigits ? "border-validationError" : "mb-3 border-inputFieldBorder"}`}
            >
              <Text
                className={`mb-1 font-PlusJakartaSans-medium-500 text-[10px] ${errors.cardLastDigits ? "text-validationError" : "text-primaryGray"}`}
              >
                Card Number
              </Text>
              <TextInput
                accessibilityLabel="Card reference, last 3 or 4 digits only"
                accessibilityHint="Optional. Do not enter the full card number."
                value={draft.cardLastDigits}
                onChangeText={updateCard}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="Last 3 or 4 digits"
                className="min-w-0 p-0 font-PlusJakartaSans-medium-500 text-sm text-primaryBlack placeholder:text-primaryGray"
                onFocus={() => {
                  cardFocused.current = true;
                  focusedMessageId.current = null;
                  revealFocusedField();
                }}
                onBlur={() => {
                  cardFocused.current = false;
                }}
              />
            </View>
            <FieldError message={errors.cardLastDigits} />
          </>
        )}
        <FieldError message={errors.rows} />
        {draft.rows.map((row, index) => (
          <View
            key={row.id}
            className={index > 0 ? "mt-4" : ""}
            onLayout={(event) => {
              rowPositions.current[row.id] = event.nativeEvent.layout.y;
            }}
          >
            <View className="mb-2 flex-row flex-wrap items-center justify-between gap-x-2">
              <Text
                accessibilityRole="header"
                className="shrink font-PlusJakartaSans-SemiBold text-base text-primaryBlack"
              >
                {index === 0 ? "Alert Manager" : `Alert Manager ${index + 1}`}
              </Text>

              <View className="flex-row flex-wrap items-center">
                {emailOnly && (
                  <Text className="px-1 font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                    Email
                  </Text>
                )}
                {allowEmail && !emailOnly && (
                  <ChannelChoice
                    label="Email"
                    alertNumber={index + 1}
                    checked={Boolean(row.email)}
                    onPress={() => updateChannels(row.id, "email", !row.email)}
                  />
                )}
                {!emailOnly && (
                  <View className="flex-row items-center">
                    {allowEmail && (
                      <Text
                        accessible={false}
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                        pointerEvents="none"
                        className="font-PlusJakartaSans-Regular text-primaryGray"
                        style={{ marginHorizontal: 8, fontSize: 20, lineHeight: 24 }}
                      >
                        |
                      </Text>
                    )}
                    <ChannelChoice
                      label="Call"
                      alertNumber={index + 1}
                      checked={row.call}
                      onPress={() => updateChannels(row.id, "call", !row.call)}
                    />
                    <ChannelChoice
                      label="SMS"
                      alertNumber={index + 1}
                      checked={row.sms}
                      onPress={() => updateChannels(row.id, "sms", !row.sms)}
                    />
                  </View>
                )}

                {(allowDeleteLast || draft.rows.length > 1) && (
                  <IncomeIconButton
                    appearance="plain"
                    tone="danger"
                    icon="trash-outline"
                    iconSize={16}
                    label={`Delete alert ${index + 1}`}
                    onPress={() => removeReminder(row.id)}
                  />
                )}
              </View>
            </View>

            <FieldError message={errors.byId[row.id]?.channels} />
            <View
              ref={(node) => {
                dateFields.current[row.id] = node;
              }}
              collapsable={false}
            >
              <TransactionSelectField
                label="Alert date"
                labelAccessory={<InfoIcon />}
                value={formatDateOnly(row.date)}
                placeholder="dd-mm-yyyy"
                isDate
                errorMessage={errors.byId[row.id]?.date}
                onPress={() => openPicker("date", row.id)}
              />
            </View>
            <TransactionSelectField
              label="Alert Time"
              value={formatAlertTime(row.time)}
              placeholder="Select time"
              errorMessage={errors.byId[row.id]?.time}
              onPress={() => openPicker("time", row.id)}
            />
            <View
              ref={(node) => {
                messageFields.current[row.id] = node;
              }}
              collapsable={false}
            >
              <AlertMessageField
                value={row.message}
                isCustom={customMessageIds.includes(row.id)}
                inputRef={(node) => {
                  messageInputs.current[row.id] = node;
                }}
                autoFocus={autoFocusMessageId === row.id}
                maxInputHeight={Math.max(
                  40,
                  Math.min(128, viewportHeight - 24),
                )}
                errorMessage={errors.byId[row.id]?.message}
                onChange={(value) => updateRow(row.id, "message", value)}
                onTemplates={() => openPicker("message", row.id)}
                onFocus={() => {
                  setAutoFocusMessageId(null);
                  cardFocused.current = false;
                  focusedMessageId.current = row.id;
                  revealFocusedField();
                }}
                onBlur={() => {
                  if (focusedMessageId.current === row.id)
                    focusedMessageId.current = null;
                }}
                onContentSizeChange={revealFocusedField}
              />
            </View>
          </View>
        ))}
        {allowAdd && (
          <ScalePressable
            accessibilityRole="button"
            onPress={() => {
              Keyboard.dismiss();
              cardFocused.current = false;
              focusedMessageId.current = null;
              scrollToAdded.current = true;
              addAlert();
            }}
            className="min-h-11 items-end justify-center web:cursor-pointer"
          >
            <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack underline">
              Add New Alert
            </Text>
          </ScalePressable>
        )}
        <View style={{ height: extraSpace }} />
      </ScrollView>
      {isPositioning && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel opening Short Text templates"
          className="absolute inset-0 z-10"
          onPress={closePicker}
        />
      )}
      {activePicker?.type === "time" && currentRow && viewportHeight > 0 && (
        <TimeWheelPicker
          value={currentRow.time}
          viewportHeight={viewportHeight}
          onApply={(value) => updateRow(currentRow.id, "time", value)}
          onClose={closePicker}
        />
      )}
      {activePicker?.type === "date" && currentRow && viewportHeight > 0 && (
        <CalendarDatePicker
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          minimumDate={new Date()}
          maximumDate={null}
          value={currentRow.date}
          onApply={(value) => updateRow(currentRow.id, "date", value)}
          onClose={closePicker}
        />
      )}
      {activePicker?.type === "message" && currentRow && viewportHeight > 0 && (
        <AlertMessagePicker
          anchor={activePicker.anchor}
          viewportHeight={viewportHeight}
          value={currentRow.message}
          onSelect={(message) => selectMessageTemplate(currentRow.id, message)}
          onCustom={() => {
            const id = currentRow.id;
            closePicker();
            setAutoFocusMessageId(id);
            startCustomMessage(id);
            requestAnimationFrame(() => messageInputs.current[id]?.focus());
          }}
          onClose={closePicker}
          templates={messageTemplates}
        />
      )}
    </View>
  );
}
