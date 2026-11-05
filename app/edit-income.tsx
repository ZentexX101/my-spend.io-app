// Opens the selected entry's Edit sheet without exposing its data in route params.
import EditIncomeSheet from "@/components/Income/EditIncomeSheet";
import IncomeMissingState from "@/components/Income/IncomeMissingState";
import { useIncomePreview } from "@/hooks/useIncomePreview";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function EditIncomeRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const { entries } = useIncomePreview();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/income");
  return entry ? (
    <EditIncomeSheet key={entry.id} entry={entry} onClose={close} />
  ) : (
    <IncomeMissingState onBack={close} />
  );
}
