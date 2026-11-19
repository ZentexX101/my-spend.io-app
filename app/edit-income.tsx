import DataRegion from "@/components/ui/DataRegion";
import { useIncomeDetail } from "@/hooks/useIncomeData";
import { incomeRecord } from "@/utils/incomeApi";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
// Opens the selected entry's Edit sheet without exposing its data in route params.
import EditIncomeSheet from "@/components/Income/EditIncomeSheet";
import IncomeMissingState from "@/components/Income/IncomeMissingState";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function EditIncomeRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const query=useIncomeDetail(Array.isArray(id)?id[0]:id);
  const sources=useCatalogOptions("Income",INCOME_SOURCE_OPTIONS);
  const entry=query.data?incomeRecord(query.data,sources):null;
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/income");
  if(query.isPending||query.error)return <DataRegion loading={query.isPending} error={query.error} retry={()=>{void query.refetch();}}/>;
  return entry ? (
    <EditIncomeSheet key={entry.id} entry={entry} onClose={close} />
  ) : (
    <IncomeMissingState onBack={close} />
  );
}
