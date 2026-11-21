// Log params and last known page count are account/filter scoped, never old rows.
import { useCallback, useRef, useState, type SetStateAction } from "react";
import { useAuth } from "@/providers/AuthContexProvider";
export default function useLogParams<
  T extends { page?: number; limit?: number },
>(initial: T) {
  const { user } = useAuth();
  const account = user?.userId;
  const owner = useRef({ account, epoch: 0 });
  if (owner.current.account !== account) {
    owner.current = { account, epoch: owner.current.epoch + 1 };
  }
  const first = useRef(initial);
  const [state, setState] = useState({
    epoch: owner.current.epoch,
    params: initial,
  });
  const setParams = useCallback(
    (next: SetStateAction<T>) =>
      setState((previous) => {
        const before =
          previous.epoch === owner.current.epoch
            ? previous.params
            : first.current;
        return {
          epoch: owner.current.epoch,
          params:
            typeof next === "function"
              ? (next as (value: T) => T)(before)
              : next,
        };
      }),
    [],
  );
  return [
    state.epoch === owner.current.epoch ? state.params : first.current,
    setParams,
  ] as const;
}
export function useLogTotal<T extends { page?: number }>(
  account: string | undefined,
  params: T,
  total?: number,
) {
  const scope = JSON.stringify([account, { ...params, page: undefined }]);
  const known = useRef<{ scope: string; total?: number }>({ scope });
  if (known.current.scope !== scope) known.current = { scope };
  if (total !== undefined) known.current.total = total;
  return known.current.total;
}
