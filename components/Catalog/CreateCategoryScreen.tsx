// Full-page Figma Name/type form, with a small anchored type menu and local validation.
import { useRef, useState } from "react";
import {
  Text,
  TextInput,
  View,
  Keyboard,
  Modal,
  Pressable,
  useWindowDimensions,
  type LayoutRectangle,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import FeaturePage from "@/components/ui/FeaturePage";
import CommonButton from "@/components/CommonButton";
import ScalePressable from "@/components/ui/ScalePressable";
import {
  CATALOG_LABELS,
  CATALOG_TYPES,
  type CatalogType,
} from "@/utils/catalog";
import { useCatalog } from "@/providers/CatalogProvider";
import { useLayoutSettledCallback } from "@/hooks/useLayoutSettledCallback";

export default function CreateCategoryScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const router = useRouter();
  const { save, pending } = useCatalog();
  const [type, setType] = useState<CatalogType>(
    CATALOG_TYPES.find((value) => value === params.type) ?? "Income",
  );
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const saving = useRef(false);
  const field = useRef<View>(null);
  const [anchor, setAnchor] = useState<LayoutRectangle | null>(null);
  const { width, height } = useWindowDimensions();
  const measureField = () =>
    field.current?.measureInWindow((x, y, w, h) => {
      if (w > 0) {
        setAnchor({ x, y, width: w, height: h });
        setOpen(true);
      }
    });
  const settle = useLayoutSettledCallback(() => measureField(), height);
  const chooseType = () => {
    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      settle.schedule(true);
    } else measureField();
  };
  return (
    <FeaturePage
      title="Create A Category"
      action={
        <CommonButton
          buttonText="Save"
          condition={pending}
          showLoadingIndicator
          onPressFunc={async () => {
            if (saving.current) return;
            saving.current = true;
            try {
              await save(type, name);
              router.dismissTo({ pathname: "/categories", params: { type } });
            } catch (failure) {
              saving.current = false;
              setError((failure as Error).message);
            }
          }}
        />
      }
    >

      <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
        Name
      </Text>
      <TextInput
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError("");
        }}
        accessibilityLabel="Category name"
        placeholder="Category name"
        className="min-h-12 rounded border border-inputFieldBorder bg-inputField px-3 font-PlusJakartaSans-medium-500 text-sm"
      />
      {!!error && (
        <Text
          accessibilityRole="alert"
          className="text-xs text-validationError"
        >
          {error}
        </Text>
      )}
      <Text className="font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
        Category
      </Text>
      <View ref={field} collapsable={false}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Choose category type"
          accessibilityState={{ expanded: open }}
          onPress={chooseType}
          className="min-h-14 flex-row items-center justify-between rounded border border-inputFieldBorder bg-inputField px-3"
        >
          <Text className="font-PlusJakartaSans-medium-500 text-sm">
            {CATALOG_LABELS[type]}
          </Text>
          <Text>⌄</Text>
        </ScalePressable>
      </View>
      <Modal
        visible={open && Boolean(anchor)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel="Close category types"
          onPress={() => setOpen(false)}
          style={{ position: "absolute", inset: 0 }}
        />
        <View
          className="rounded-lg border border-inputFieldBorder bg-white p-2"
          style={{
            position: "absolute",
            left: Math.max(
              12,
              Math.min(anchor?.x ?? 20, width - (anchor?.width ?? 300) - 12),
            ),
            top: Math.max(
              16,
              Math.min(
                (anchor?.y ?? 150) + (anchor?.height ?? 56) + 4,
                height - 340,
              ),
            ),
            width: Math.min(anchor?.width ?? 300, width - 24),
            elevation: 8,
            boxShadow: "0px 4px 16px #00000020",
          }}
        >
          {CATALOG_TYPES.map((value) => (
            <ScalePressable
              key={value}
              onPress={() => {
                setType(value);
                setOpen(false);
                setError("");
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: type === value }}
              className={`min-h-11 justify-center rounded px-3 ${type === value ? "bg-inputField" : "bg-white"}`}
            >
              <Text className="font-PlusJakartaSans-Regular text-xs">
                {CATALOG_LABELS[value]}
              </Text>
            </ScalePressable>
          ))}
          <CommonButton
            variant="secondary"
            size="compact"
            buttonText="Close"
            onPressFunc={() => setOpen(false)}
          />
        </View>
      </Modal>
    </FeaturePage>
  );
}
