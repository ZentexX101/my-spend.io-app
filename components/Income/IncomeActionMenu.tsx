// Anchors Edit/Details/Delete actions to one row without dimming the list.
import DeleteIcon from "@/assets/icons/income/income-action-delete.svg";
import DetailsIcon from "@/assets/icons/income/income-action-details.svg";
import EditIcon from "@/assets/icons/income/income-action-edit.svg";
import { IncomeIcon } from "@/components/Income/IncomeIconButton";
import ScalePressable from "@/components/ui/ScalePressable";
import { useEffect } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";

export type IncomeRowAction =
  | "edit"
  | "details"
  | "delete"
  | "manage-alert"
  | "schedule";

interface IncomeActionMenuProps {
  entity?:
    | "Income"
    | "Expense"
    | "Product"
    | "Subscription"
    | "Loan"
    | "Notification";
  detailsLabel?: string;
  canManageAlert?: boolean;
  anchor: LayoutRectangle;
  viewport: { width: number; height: number };
  bottomClearance: number;
  onClose: () => void;
  onAction: (action: IncomeRowAction) => void;
}

const ACTIONS = [
  { id: "edit", label: "Edit" },
  { id: "details", label: "Details" },
  { id: "delete", label: "Delete" },
] as const;
const MENU_WIDTH = 144;
const EDGE_GAP = 12;

export default function IncomeActionMenu({
  entity = "Income",
  detailsLabel = "Details",
  canManageAlert = entity !== "Income" && entity !== "Expense",
  anchor,
  viewport,
  bottomClearance,
  onClose,
  onAction,
}: IncomeActionMenuProps) {
  const actions: { id: IncomeRowAction; label: string }[] = [
    ...ACTIONS.slice(0, 2),
    ...(canManageAlert && entity !== "Income"
      ? [{ id: "manage-alert" as const, label: "Set Alert" }]
      : []),
    ...(entity === "Loan"
      ? [{ id: "schedule" as const, label: "Loan Schedule" }]
      : []),
    ACTIONS[2],
  ];
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onClose();
        return true;
      },
    );
    return () => subscription.remove();
  }, [onClose]);
  const width = Math.min(
    MENU_WIDTH,
    Math.max(0, viewport.width - EDGE_GAP * 2),
  );
  const bottomLimit = viewport.height - bottomClearance - EDGE_GAP;
  const height = Math.min(
    24 + actions.length * 44 + (actions.length - 1) * 6,
    Math.max(0, bottomLimit - EDGE_GAP),
  );
  const left = Math.max(
    EDGE_GAP,
    Math.min(
      anchor.x + anchor.width - width,
      viewport.width - width - EDGE_GAP,
    ),
  );
  const below = anchor.y + anchor.height + 4;
  const preferredTop =
    below + height <= bottomLimit ? below : anchor.y - height - 4;
  const top = Math.max(EDGE_GAP, Math.min(preferredTop, bottomLimit - height));

  return (
    <View className="absolute inset-0" style={{ zIndex: 25 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close ${entity.toLowerCase()} actions`}
        onPress={onClose}
        className="absolute inset-0"
      />
      <View
        accessibilityViewIsModal
        className="absolute rounded-md border border-inputFieldBorder bg-white px-2 py-3 shadow-xl"
        style={{ left, top, width, height }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {actions.map((action) => (
            <ScalePressable
              key={action.id}
              accessibilityRole="button"
              accessibilityLabel={`${action.id === "details" ? detailsLabel : action.label} ${entity.toLowerCase()}`}
              onPress={() => onAction(action.id)}
              className={`min-h-11 flex-row items-center gap-2 rounded-md px-2 web:cursor-pointer ${action.id === "delete" ? "bg-subtleSurface" : "bg-white"}`}
            >
              {({ pressed }) => (
                <>
                  <View className="h-5 w-5 items-center justify-center">
                    {action.id === "manage-alert" ||
                    action.id === "schedule" ? (
                      <IncomeIcon
                        name={
                          action.id === "schedule"
                            ? "calendar-outline"
                            : "notifications-outline"
                        }
                        size={18}
                        className={
                          pressed ? "text-primaryGreen" : "text-primaryBlack"
                        }
                      />
                    ) : action.id === "edit" ? (
                      <EditIcon
                        accessible={false}
                        color={pressed ? "#00A46B" : "#212121"}
                      />
                    ) : action.id === "details" ? (
                      <DetailsIcon
                        accessible={false}
                        color={pressed ? "#00A46B" : "#212121"}
                      />
                    ) : (
                      <DeleteIcon
                        accessible={false}
                        color={pressed ? "#00A46B" : "#212121"}
                      />
                    )}
                  </View>
                  <Text className="font-PlusJakartaSans-medium-500 text-xs text-primaryBlack">
                    {action.id === "details" ? detailsLabel : action.label}
                  </Text>
                </>
              )}
            </ScalePressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
