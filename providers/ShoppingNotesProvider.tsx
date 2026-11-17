// One session store shared by the Notes routes and Home; no backend conversion is simulated.
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { normalizeNote, type ShoppingNote } from "@/utils/shoppingNotes";
type NotesState = {
  notes: ShoppingNote[];
  save: (note: ShoppingNote, existing?: boolean) => void;
  remove: (id: string) => void;
};
const NotesContext = createContext<NotesState | null>(null);
export function ShoppingNotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<ShoppingNote[]>([]);
  const current = useRef(notes);
  const value = useMemo(
    () => ({
      notes,
      save(note: ShoppingNote, existing = false) {
        if (existing && !current.current.some((row) => row.id === note.id))
          throw Error("This note no longer exists.");
        const saved = normalizeNote(note);
        current.current = [
          saved,
          ...current.current.filter((row) => row.id !== saved.id),
        ];
        setNotes(current.current);
      },
      remove(id: string) {
        current.current = current.current.filter((row) => row.id !== id);
        setNotes(current.current);
      },
    }),
    [notes],
  );
  return (
    <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
  );
}
export function useShoppingNotes() {
  const value = useContext(NotesContext);
  if (!value) throw Error("ShoppingNotesProvider is required.");
  return value;
}
