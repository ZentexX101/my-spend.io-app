// Opens the selected Expense Edit sheet without exposing its data in route params.
import EditExpenseSheet from "@/components/Expense/EditExpenseSheet";
import ExpenseMissingState from "@/components/Expense/ExpenseMissingState";
import { useExpensePreview } from "@/hooks/useExpensePreview";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function EditExpenseRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const { entries } = useExpensePreview();
  const entry = entries.find(
    (item) => item.id === (Array.isArray(id) ? id[0] : id),
  );
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/expense");
  return entry ? (
    <EditExpenseSheet key={entry.id} entry={entry} onClose={close} />
  ) : (
    <ExpenseMissingState onBack={close} />
  );
}
