// Server list/page/detail cache is account scoped. Home latest4 shares the same invalidation family.
import { useAuth } from "@/providers/AuthContexProvider";
import { useQuery } from "@tanstack/react-query";
import { getNotes, getNote, type NoteParams } from "@/api/apis/noteService";
export function useNotesList(params: NoteParams = {}) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["notes", user?.userId, "list", params],
    enabled: !!user?.userId && !isLoading,
    queryFn: ({ signal }) => getNotes(user!.userId, params, signal),
    retry: 1,
  });
}
export function useNoteDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["notes", user?.userId, "detail", id],
    enabled: !!user?.userId && !isLoading && !!id,
    queryFn: ({ signal }) => getNote(id!, user!.userId, signal),
    retry: (count, error) =>
      (error as { response?: { status?: number } }).response?.status !== 404 &&
      count < 1,
  });
}
