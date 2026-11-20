import { getIncomes, writeIncome } from "@/api/apis/incomeService";
import { useAuth } from "@/providers/AuthContexProvider";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { incomePayload, incomeRecord, type IncomeRecord } from "@/utils/incomeApi";
import { useCatalogOptions } from "@/providers/CatalogProvider";
// Owns session-only Income records shared by Submit, Overview, Edit and Details.
import type { IncomeEntry } from "@/types/Income";
import type { IncomeDraft } from "@/types/Transaction";
import { INCOME_SOURCE_OPTIONS as DEFAULT_INCOME_SOURCE_OPTIONS } from "@/utils/constants/transaction";
import { validateIncomeDraft } from "@/utils/validators/incomeValidator";
import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

interface IncomePreviewContextValue {
  entries: IncomeEntry[];
  loading: boolean;
  error: unknown;
  pending: boolean;
  refetch: () => void;
  addIncome: (draft: IncomeDraft) => Promise<string>;
  updateIncome: (id: string, draft: IncomeDraft) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
}

export const IncomePreviewContext = createContext<
  IncomePreviewContextValue | undefined
>(undefined);

export function IncomePreviewProvider({ children }: { children: ReactNode }) {
  const INCOME_SOURCE_OPTIONS = useCatalogOptions("Income", DEFAULT_INCOME_SOURCE_OPTIONS);
  const { user, isLoading } = useAuth();
  const owner = useRef(user?.userId); owner.current = user?.userId;
  const client = useQueryClient();
  const key = useMemo(()=>["incomes", user?.userId, "collection"],[user?.userId]);
  const query = useQuery({queryKey:key, enabled:!!user?.userId && !isLoading, queryFn:({signal})=>getIncomes(user!.userId,{},signal)});
  // Backend already includes the complete unfiltered collection; never derive totals from one log page.
  const entries = useMemo(()=>!isLoading && user ? (query.data?.incomesWithoutLimit || []).map(row=>incomeRecord(row,INCOME_SOURCE_OPTIONS)) : [],[isLoading,user,query.data,INCOME_SOURCE_OPTIONS]);
  const mutation = useMutation({ mutationFn:writeIncome, retry:false, gcTime:0, meta:{persist:false} });
  const pending = useRef(false);
  const write = useCallback(async (input: Parameters<typeof writeIncome>[0]) => {
    if (!user || owner.current !== user.userId || pending.current) throw Error("Please wait or sign in again.");
    const account = user.userId; pending.current=true;
    try {
      const record=await mutation.mutateAsync(input);
      const mapped=incomeRecord(record,INCOME_SOURCE_OPTIONS);
      if(owner.current!==account) throw Error("Your account has changed.");
      client.setQueryData<{incomesWithoutLimit:IncomeRecord[]}>(key, old=>old?{...old,incomesWithoutLimit:input.remove?old.incomesWithoutLimit.filter(row=>row.incomeId!==record.incomeId):[record,...old.incomesWithoutLimit.filter(row=>row.incomeId!==record.incomeId)]}:old);
      client.setQueryData(["incomes",account,"detail",record.incomeId],input.remove?null:record);
      void client.invalidateQueries({queryKey:["incomes",account]});
      void client.invalidateQueries({queryKey:["homeStats",account]});
      void client.invalidateQueries({queryKey:["reports",account]});
      return mapped.id;
    } finally { pending.current=false; }
  },[user,mutation,client,key,INCOME_SOURCE_OPTIONS]);
  const value: IncomePreviewContextValue = {
    entries, loading:query.isPending && !!user, error:query.error, pending:mutation.isPending, refetch:()=>{void query.refetch();},
    addIncome: async draft=>{ if(Object.keys(validateIncomeDraft(draft)).length) throw Error("Check the Income amount, date and source."); return write({payload:incomePayload(draft,INCOME_SOURCE_OPTIONS)}); },
    updateIncome: async(id,draft)=>{if(Object.keys(validateIncomeDraft(draft)).length)throw Error("Check the Income amount, date and source.");await write({id,payload:incomePayload(draft,INCOME_SOURCE_OPTIONS)});},
    deleteIncome:async id=>{await write({id,remove:true});},
  };
  return (
    <IncomePreviewContext.Provider value={value}>
      {children}
    </IncomePreviewContext.Provider>
  );
}
