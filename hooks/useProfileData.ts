// Profile cache owns reads; confirmed returned users are persisted through Auth before Save success.
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  getUserProfile,
  updateUserProfile,
  type ProfileUpdate,
} from "@/api/apis/userService";
import type { User } from "@/types/User";
export function useProfileData() {
  const { user, updateUser, isLoading } = useAuth();
  const account = user?.userId;
  const owner = useRef(account);
  owner.current = account;
  const client = useQueryClient();
  const key = ["profile", account];
  const query = useQuery({
    queryKey: key,
    enabled: !!account && !isLoading,
    initialData: user || undefined,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const fresh = await getUserProfile(signal);
      if (fresh.userId !== account) throw Error("Profile identity changed.");
      return { ...user, ...fresh };
    },
  });
  const mutation = useMutation({
    mutationFn: updateUserProfile,
    retry: false,
    gcTime: 0,
    meta: { persist: false },
  });
  const lock = useRef(false);
  const confirmed = useRef<{ user: User; payload: string } | null>(null);
  const confirmedOwner = useRef(account);
  if (confirmedOwner.current !== account) {
    confirmed.current = null;
    confirmedOwner.current = account;
  }
  const save = async (payload: ProfileUpdate) => {
    if (lock.current) throw Error("Please wait for Profile Save.");
    lock.current = true;
    const active = () => !!account && owner.current === account;
    try {
      await client.cancelQueries({ queryKey: key });
      if (!active()) throw Error("Your account has changed.");
      const requested = JSON.stringify(payload);
      if (confirmed.current) {
        const previous = confirmed.current;
        await updateUser(previous.user);
        if (!active()) throw Error("Your account has changed.");
        client.setQueryData(key, previous.user);
        confirmed.current = null;
        if (previous.payload === requested) return previous.user;
      }
      const response = await mutation.mutateAsync(payload);
      const saved = { ...user, ...response };
      if (!active() || saved.userId !== account)
        throw Error("Your account has changed.");
      confirmed.current = { user: saved, payload: requested };
      try {
        await updateUser(saved);
      } catch {
        throw Error(
          "Profile saved on the server, but local synchronization failed. Retry Save to synchronize; the confirmed update will not be sent again.",
        );
      }
      if (!active()) throw Error("Your account has changed.");
      confirmed.current = null;
      client.setQueryData(key, saved);
      return saved;
    } finally {
      lock.current = false;
    }
  };
  return {
    profile: query.data || user,
    loading: query.isPending,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
    save,
    pending: mutation.isPending,
  };
}
