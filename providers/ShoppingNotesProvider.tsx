// Async Notes facade owns mutation locks, not an independent confirmed store. All records live in account-scoped TanStack cache.
import {
  createContext,
  useEffect,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthContexProvider";
import {
  writeNote,
  convertNote,
  getNote,
  noteItems,
  notePayload,
  nextNoteStatus,
  type SavedNote,
  type NotePatch,
} from "@/api/apis/noteService";
import { getExpenses } from "@/api/apis/expenseService";
import type { ShoppingNote, NoteStatus, NoteItem } from "@/utils/shoppingNotes";
import { getErrorMessage } from "@/utils/errrorHandler";
type State = {
  busy: boolean;
  progress: (
    id: string,
    items: NoteItem[],
    status: NoteStatus,
  ) => Promise<SavedNote>;
  save: (note: ShoppingNote, existing?: boolean) => Promise<SavedNote>;
  remove: (id: string) => Promise<void>;
  setStatus: (id: string, status: NoteStatus) => Promise<SavedNote>;
  convert: (id: string, draft?: ShoppingNote) => Promise<SavedNote>;
  verify: (id: string) => Promise<SavedNote>;
};
const Context = createContext<State | null>(null);
export function ShoppingNotesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth(),
    client = useQueryClient(),
    account = user?.userId,
    owner = useRef(account);
  owner.current = account;
  const [busy, setBusy] = useState(false),
    lock = useRef(false),
    unknownConversions = useRef(new Set<string>()),
    unknownCreates = useRef(new Set<string>());
  useEffect(() => {
    unknownCreates.current.clear();
    unknownConversions.current.clear();
  }, [account]);
  const mutation = useMutation({
    mutationFn: (task: () => Promise<SavedNote>) => task(),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const check = () => {
    if (!account || owner.current !== account)
      throw Error("Your account has changed. Please sign in again.");
  };
  const seed = async (note: SavedNote) => {
    check();
    await client.cancelQueries({
      queryKey: ["notes", account, "detail", note.id],
      exact: true,
    });
    check();
    client.setQueryData(["notes", account, "detail", note.id], note);
  };
  const invalidate = (financial = false) => {
    if (owner.current !== account) return;
    for (const prefix of financial
      ? ["notes", "expenses", "homeStats", "budgets", "reports"]
      : ["notes"])
      void client.invalidateQueries({ queryKey: [prefix, account] });
  };
  const run = async (task: () => Promise<SavedNote>, financial = false) => {
    check();
    if (lock.current) throw Error("A Note action is already in progress.");
    lock.current = true;
    setBusy(true);
    try {
      const row = await mutation.mutateAsync(task);
      check();
      return row;
    } finally {
      lock.current = false;
      setBusy(false);
      mutation.reset();
      invalidate(financial);
    }
  };
  // Unknown/409 conversions verify both Note flags and linked Expenses before any possible manual retry; never compensate/delete.
  const verify = async (id: string) => {
    check();
    const row = await getNote(id, account!);
    check();
    await seed(row);
    if (row.expenseConverted) {
      invalidate(true);
      return row;
    }
    const expenses = await getExpenses(account!, { noLimit: true });
    check();
    if (expenses.expensesWithoutLimit.some((e) => e.expenseOf === id)) {
      unknownConversions.current.add(account + ":" + id);
      invalidate(true);
      throw Error(
        "A linked Expense already exists, but the Note flags are not confirmed. Do not convert again; refresh or ask support to reconcile it.",
      );
    }
    return row;
  };
  const save = (note: ShoppingNote, existing = false) =>
    run(async () => {
      const fingerprint = account + ":" + JSON.stringify(notePayload(note));
      if (!existing && unknownCreates.current.has(fingerprint))
        throw Error(
          "This create has an unconfirmed result. Check the Notes list before creating it again.",
        );
      if (existing) {
        const current = await getNote(note.id, account!);
        check();
        if (current.expenseConverted)
          throw Error(
            "This Note is already in Expenses; editing items is locked.",
          );
      }
      try {
        const row = await writeNote(
          existing
            ? { kind: "update", id: note.id, patch: notePayload(note) }
            : { kind: "create", note },
          account!,
        );
        await seed(row);
        return row;
      } catch (error) {
        check();
        const status = (error as { response?: { status?: number } }).response
          ?.status;
        if (!status || status >= 500) {
          if (!existing) unknownCreates.current.add(fingerprint);
          if (existing)
            await getNote(note.id, account!)
              .then(async (row) => {
                if (owner.current === account) await seed(row);
              })
              .catch(() => undefined);
          throw Error(
            "The Note save result is unconfirmed. Check current server data before repeating Save. " +
              getErrorMessage(error),
          );
        }
        throw error;
      }
    });
  const progress = (id: string, items: NoteItem[], status: NoteStatus) =>
    run(async () => {
      const row = await writeNote(
        { kind: "update", id, patch: { items: noteItems(items), status } },
        account!,
      );
      await seed(row);
      return row;
    });
  const setStatus = (id: string, status: NoteStatus) =>
    run(async () => {
      const row = await writeNote(
        { kind: "update", id, patch: { status } },
        account!,
      );
      await seed(row);
      return row;
    });
  const remove = async (id: string) => {
    await run(async () => {
      try {
        const row = await writeNote({ kind: "delete", id }, account!);
        check();
        client.removeQueries({
          queryKey: ["notes", account, "detail", id],
          exact: true,
        });
        return row;
      } catch (error) {
        try {
          await getNote(id, account!);
        } catch (readError) {
          if (
            (readError as { response?: { status?: number } }).response
              ?.status === 404
          ) {
            check();
            client.removeQueries({
              queryKey: ["notes", account, "detail", id],
              exact: true,
            });
            return { id } as SavedNote;
          }
        }
        throw error;
      }
    });
  };
  const convert = (id: string, draft?: ShoppingNote) =>
    run(async () => {
      const key = account + ":" + id;
      let progressSaved = false;
      if (unknownConversions.current.has(key)) {
        const verified = await verify(id);
        if (verified.expenseConverted) return verified;
        throw Error(
          "The earlier conversion result remains unconfirmed. It has not been resent. Refresh and verify with support before another conversion.",
        );
      }
      let current = await getNote(id, account!);
      check();
      if (current.expenseConverted) {
        await seed(current);
        return current;
      }
      if (draft) {
        const patch: NotePatch = {
          items: noteItems(draft.items),
          status: nextNoteStatus(draft.items),
        };
        current = await writeNote({ kind: "update", id, patch }, account!);
        check();
        await seed(current);
        progressSaved = true;
      }
      if (!current.purchasedItems)
        throw Error(
          "Mark at least one item purchased before adding to Expenses.",
        );
      try {
        const row = await convertNote(id, account!);
        check();
        await seed(row);
        return row;
      } catch (error) {
        check();
        const status = (error as { response?: { status?: number } }).response
          ?.status;
        if (!status || status === 409 || status >= 500) {
          unknownConversions.current.add(key);
          try {
            const verified = await verify(id);
            if (verified.expenseConverted) return verified;
          } catch {}
          throw Error(
            (progressSaved ? "Shopping progress was saved. " : "") +
              "Expense conversion is unconfirmed. It has not been retried; use Verify result before proceeding. " +
              getErrorMessage(error),
          );
        }
        throw Error(
          (progressSaved
            ? "Shopping progress was saved, but the Expense was not added. "
            : "") + getErrorMessage(error),
        );
      }
    }, true);
  return (
    <Context.Provider
      value={{
        busy,
        save,
        remove,
        setStatus,
        convert,
        verify: (id) => run(() => verify(id), true),
        progress,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useShoppingNotes() {
  const value = useContext(Context);
  if (!value) throw Error("ShoppingNotesProvider is required.");
  return value;
}
