import { useCustomInitialBackground } from "@/hooks/useCustomInitialBackground";
import useReadFetching from "@/hooks/useReadFetching";
// Six website catalog groups, one active list; custom edits stay session-local.
import { useState, useEffect } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import FeaturePage from "@/components/ui/FeaturePage";
import ScalePressable from "@/components/ui/ScalePressable";
import CommonButton from "@/components/CommonButton";
import IncomeIconButton from "@/components/Income/IncomeIconButton";
import { CATALOG_DEFAULTS, useCatalog } from "@/providers/CatalogProvider";
import {
  CATALOG_TYPES,
  CATALOG_LABELS,
  type CatalogType,
} from "@/utils/catalog";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { IncomeSourceIcon } from "@/components/Transactions/IncomeSourcePicker";
import ExpenseCategoryIcon from "@/components/Transactions/ExpenseCategoryIcon";
import ProductCategoryIcon from "@/components/Transactions/ProductCategoryIcon";
import SubscriptionCategoryIcon from "@/components/Transactions/SubscriptionCategoryIcon";
import { PaymentMethodIcon } from "@/components/Transactions/PaymentMethodPicker";
import { getErrorMessage } from "@/utils/errrorHandler";
import EditIcon from "@/assets/icons/income/income-edit-field.svg";

export default function CatalogScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const fetching = useReadFetching([["catalog", "custom"]]);
  const { custom, save, remove, loading: initialLoading, pending: catalogBusy, error: loadError, refetch } = useCatalog();
  const loading = initialLoading || fetching;
  const { showInfo, showError, showAlert } = useAlertDialog();
  const [type, setType] = useState<CatalogType>("Income");
  const [all, setAll] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [name, setName] = useState("");
  useEffect(() => { const selected = CATALOG_TYPES.find(value => value === params.type); if (selected) { setType(selected); setAll(false); setMenu(null); setEdit(null); } }, [params.type]);
  const rows = [
    ...CATALOG_DEFAULTS[type].map((row) => ({ ...row, fixed: true })),
    ...custom
      .filter((row) => row.type === type)
      .map((row) => ({ ...row, fixed: false })),
  ];
  const pending = () =>
    showInfo(
      "This default or previously selected choice is preserved for now. Editing/deletion rules will be connected with the API.",
      "Category action pending",
    );
  const update = async (id: string) => {
    try {
      await save(type, name, id);
      setEdit(null);
    } catch (error) {
      showError((error as Error).message);
    }
  };
  return (
    <FeaturePage notifications={!edit && !menu} title="Categories" refreshScopes={[["catalog", "custom"]]} refreshEnabled={!edit && !menu && !catalogBusy}>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {CATALOG_TYPES.map((value) => (
          <ScalePressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: type === value }}
            onPress={() => {
              setType(value);
              setAll(false);
              setEdit(null);
              setMenu(null);
            }}
            className={`min-h-11 justify-center rounded-lg px-3 ${type === value ? "bg-primaryGreen" : "bg-inputField"}`}
          >
            <Text
              className={`font-PlusJakartaSans-medium-500 text-xs ${type === value ? "text-white" : "text-primaryBlack"}`}
            >
              {CATALOG_LABELS[value]}
            </Text>
          </ScalePressable>
        ))}
      </ScrollView>
      <View className="flex-row items-center justify-between">
        <Text className="font-PlusJakartaSans-SemiBold text-sm text-primaryBlack">
          {CATALOG_LABELS[type].endsWith("Category") ? CATALOG_LABELS[type].replace("Category", "Categories") : `${CATALOG_LABELS[type]}s`}
        </Text>
        <IncomeIconButton
          icon="add"
          tone="solid"
          label={`Add ${CATALOG_LABELS[type].toLowerCase()}`}
          onPress={() =>
            router.push({ pathname: "/create-category", params: { type } })
          }
        />
      </View>
      {loading ? <View accessibilityLabel="Loading categories" accessibilityRole="progressbar" className="gap-3">{[0,1,2,3,4].map(key => <View key={key} className="h-11 rounded bg-inputField" />)}</View> : loadError ? <CommonButton variant="secondary" buttonText="Unable to load categories. Retry" onPressFunc={refetch} /> : (all ? rows : rows.slice(0, 5)).map((row) => (
        <View key={row.id} className="gap-2">
          <View className="min-h-11 flex-row items-center gap-2">
            <CatalogIcon type={type} id={row.id} name={row.name} color={custom.find(item => item.id === row.id)?.color} />
            {edit === row.id ? (
              <TextInput
                accessibilityLabel="Category name"
                value={name}
                onChangeText={setName}
                onSubmitEditing={() => update(row.id)}
                className="min-h-11 flex-1 rounded border border-primaryGreen bg-inputField px-2 font-PlusJakartaSans-Regular text-sm"
                autoFocus
              />
            ) : (
              <Text className="flex-1 font-PlusJakartaSans-medium-500 text-sm text-primaryBlack">
                {row.name}
              </Text>
            )}
            <ScalePressable
              accessibilityLabel={`Actions for ${row.name}`}
              onPress={() => {
                if (edit) setEdit(null);
                setMenu(menu === row.id ? null : row.id);
              }}
              className="h-11 w-11 items-center justify-center"
            >
              <EditIcon />
            </ScalePressable>
          </View>
          {edit === row.id && (
            <View className="flex-row justify-end gap-3">
              <CommonButton
                size="compact"
                buttonText="Save"
                onPressFunc={() => update(row.id)}
              />
              <CommonButton
                variant="secondary"
                size="compact"
                buttonText="Cancel"
                onPressFunc={() => setEdit(null)}
              />
            </View>
          )}
          {menu === row.id && (
            <View className="flex-row justify-end gap-3 rounded-lg border border-inputFieldBorder p-2">
              <CommonButton
                variant="secondary"
                size="compact"
                buttonText="Edit"
                onPressFunc={() => {
                  setMenu(null);
                  if (
                    row.fixed ||
                    custom.find((item) => item.id === row.id)?.locked
                  )
                    pending();
                  else {
                    setEdit(row.id);
                    setName(row.name);
                  }
                }}
              />
              {!row.fixed && (
                <CommonButton
                  variant="destructive"
                  size="compact"
                  buttonText="Delete"
                  onPressFunc={() => {
                    setMenu(null);
                    if (
                      row.fixed ||
                      custom.find((item) => item.id === row.id)?.locked
                    )
                      return pending();
                    showAlert({
                      title: "Delete category?",
                      message: `Delete ${row.name} from your categories?`,
                      type: "warning",
                      presentation: "destructive-confirm",
                      showCancel: true,
                      confirmText: "Delete",
                      onConfirm: () => {
                        void remove(row.id).catch(error => showError(getErrorMessage(error)));
                      },
                    });
                  }}
                />
              )}
              <CommonButton
                variant="secondary"
                size="compact"
                buttonText="Close"
                onPressFunc={() => setMenu(null)}
              />
            </View>
          )}
        </View>
      ))}
      {rows.length > 5 && (
        <CommonButton
          variant="secondary"
          buttonText={all ? "View Less" : "View More"}
          onPressFunc={() => setAll(!all)}
        />
      )}
    </FeaturePage>
  );
}
function CatalogIcon({
  type,
  id,
  name,
  color,
}: {
  type: CatalogType;
  id: string;
  name: string;
  color?: string;
}) {
  const isInitial =
    type === "Event" || !CATALOG_DEFAULTS[type].some((row) => row.id === id);
  const initialBackground = useCustomInitialBackground(
    type,
    { id, name, color },
    isInitial,
  );
  if (isInitial)
    return (
      <View
        className={`${CATALOG_DEFAULTS[type].some(row => row.id === id) ? "h-6 w-6" : "h-8 w-8"} items-center justify-center rounded-full`}
        style={{ backgroundColor: initialBackground }}
      >
        <Text className="text-xs text-white">
          {name.charAt(0).toUpperCase()}
        </Text>
      </View>
    );
  if (type === "Income")
    return (
      <IncomeSourceIcon
        source={
          CATALOG_DEFAULTS.Income.find((row) => row.id === id) ?? { id, name }
        }
      />
    );
  if (type === "Expense")
    return (
      <ExpenseCategoryIcon
        category={
          CATALOG_DEFAULTS.Expense.find((row) => row.id === id) ?? { id, name }
        }
      />
    );
  if (type === "Product")
    return (
      <ProductCategoryIcon
        category={
          CATALOG_DEFAULTS.Product.find((row) => row.id === id) ?? { id, name }
        }
      />
    );
  if (type === "Subscription")
    return (
      <SubscriptionCategoryIcon
        category={
          CATALOG_DEFAULTS.Subscription.find((row) => row.id === id) ?? {
            id,
            name,
          }
        }
      />
    );
  if (type === "Transaction")
    return (
      <PaymentMethodIcon
        method={
          CATALOG_DEFAULTS.Transaction.find((row) => row.id === id) ?? {
            id,
            name,
          }
        }
      />
    );
  return (
    <View className="h-6 w-6 items-center justify-center rounded-full bg-primaryGreen">
      <Text className="text-xs text-white">{name.charAt(0)}</Text>
    </View>
  );
}
